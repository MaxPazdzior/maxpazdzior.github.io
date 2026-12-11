import { escapeHtml } from "../utils/dom.js";

// Großansicht der Discord-Kachel: zeigt alle Aktivitäten ungekürzt, mit Bildern, Zeiten und Links.
// Öffnet sich als <dialog> im Vordergrund; Esc, der Schließen-Knopf oder ein Klick daneben schließen sie.

const esc = (text) => escapeHtml(text ?? "").replace(/"/g, "&quot;");

const DEVICES = {
  desktop: { icon: "fa-solid fa-desktop", text: "Am PC" },
  mobile: { icon: "fa-solid fa-mobile-screen", text: "Am Handy" },
  web: { icon: "fa-solid fa-globe", text: "Im Browser" },
};

/**
 * @param helpers Texte und Formatierer aus presence.js, damit beide Ansichten gleich formulieren.
 */
export function createPresenceDialog({ statusLabels, idleActivity, formatElapsed, formatTrackTime }) {
  const dialog = document.createElement("dialog");
  dialog.className = "presence-dialog";
  dialog.setAttribute("aria-labelledby", "presence-dialog-title");
  dialog.innerHTML = `
    <div class="pd-inner">
      <button class="pd-close" type="button" aria-label="Schließen"><i class="fa-solid fa-xmark"></i></button>
      <div class="pd-content"></div>
    </div>`;
  document.body.append(dialog);

  const content = dialog.querySelector(".pd-content");
  let shownKey = "";
  let presence = null;

  dialog.querySelector(".pd-close").addEventListener("click", () => dialog.close());
  // Klick auf den abgedunkelten Bereich neben dem Fenster
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  function activityHtml(activity) {
    const media = activity.art
      ? `<img src="${esc(activity.art)}" alt="" width="88" height="88">`
      : `<i class="${esc(activity.icon)}"></i>`;
    const lines = (activity.lines || []).map((line) => `<p>${esc(line)}</p>`).join("");
    const hasProgress = activity.kind === "spotify" && activity.start && activity.end > activity.start;
    const progress = hasProgress
      ? `<div class="live-progress pd-progress" data-start="${activity.start}" data-end="${activity.end}"><i></i><span></span></div>`
      : "";
    const elapsed = !hasProgress && activity.start ? `<p class="pd-time" data-start="${activity.start}"><i class="fa-regular fa-clock"></i><span></span></p>` : "";
    const link = activity.link
      ? `<a class="pd-link" href="${esc(activity.link)}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i>${esc(activity.linkLabel || "Öffnen")}</a>`
      : "";

    return `
      <li class="pd-activity" data-kind="${esc(activity.kind)}">
        <div class="pd-media">${media}</div>
        <div class="pd-text">
          <span class="pd-label"><i class="${esc(activity.icon)}"></i>${esc(activity.label || "")}</span>
          <h3>${esc(activity.title)}</h3>
          ${lines}${progress}${elapsed}${link}
        </div>
      </li>`;
  }

  function build() {
    const { status, avatar, name, customStatus, devices, activities } = presence;
    const shown = activities.filter((activity) => activity.kind !== "custom");
    const idle = idleActivity[status];
    const list = shown.length
      ? shown.map(activityHtml).join("")
      : `<li class="pd-activity pd-idle"><div class="pd-media"><i class="${esc(idle.icon)}"></i></div><div class="pd-text"><h3>${esc(idle.text)}</h3></div></li>`;
    const deviceList = devices.map((device) => `<span><i class="${DEVICES[device].icon}"></i>${DEVICES[device].text}</span>`).join("");

    content.innerHTML = `
      <header class="pd-head">
        <div class="live-avatar pd-avatar">
          ${avatar ? `<img src="${esc(avatar)}" alt="" width="84" height="84">` : `<i class="fa-brands fa-discord"></i>`}
          <span class="live-dot"></span>
        </div>
        <div class="pd-who">
          <h2 id="presence-dialog-title">${esc(name || "Max")}</h2>
          <p class="pd-status"><span class="live-badge"><i></i>Live</span>${esc(statusLabels[status])} auf Discord</p>
          ${deviceList ? `<p class="pd-devices">${deviceList}</p>` : ""}
        </div>
      </header>
      ${customStatus ? `<p class="pd-custom"><i class="fa-regular fa-comment"></i><span>${esc(customStatus)}</span></p>` : ""}
      <ul class="pd-list">${list}</ul>
      <p class="pd-foot"><i class="fa-brands fa-discord"></i>Aktualisiert sich automatisch, solange das Fenster offen ist.</p>`;
  }

  /** Laufzeiten und Spotify-Fortschritt jede Sekunde weiterzählen, ohne alles neu aufzubauen. */
  function tick() {
    const now = Date.now();
    for (const element of content.querySelectorAll(".pd-time[data-start]")) {
      element.querySelector("span").textContent = formatElapsed(Number(element.dataset.start));
    }
    for (const element of content.querySelectorAll(".pd-progress[data-start]")) {
      const start = Number(element.dataset.start);
      const total = Number(element.dataset.end) - start;
      const played = Math.min(Math.max(now - start, 0), total);
      element.querySelector("i").style.setProperty("--progress", `${((played / total) * 100).toFixed(2)}%`);
      element.querySelector("span").textContent = `${formatTrackTime(played)} / ${formatTrackTime(total)}`;
    }
  }

  function render(next) {
    presence = next;
    if (!dialog.open || !presence) return;
    dialog.dataset.presence = presence.status;
    // Nur neu aufbauen, wenn sich die Daten geändert haben, sonst flackern Bilder und Fokus.
    const key = JSON.stringify(presence);
    if (key !== shownKey) {
      shownKey = key;
      build();
    }
    tick();
  }

  return {
    render,
    open(current) {
      if (!current) return;
      dialog.showModal();
      shownKey = "";
      render(current);
    },
  };
}
