import { select, restartAnimation } from "../utils/dom.js";
import { showToast } from "../utils/feedback.js";
import { workerUrl } from "../utils/worker.js";

// Willkommenskarte mit Besucherzähler und Gästebuch. Die Daten kommen vom Cloudflare Worker in worker/.
// Neue Nachrichten erscheinen erst, wenn Max sie freigibt: Seite mit #admin öffnen und Passwort eingeben.
const REFRESH_MS = 15_000;
const MAX_NAME = 32;
const MIN_TEXT = 2;
const MAX_TEXT = 500;
const NEAR_BOTTOM_PX = 40;
const ADMIN_STORAGE_KEY = "gaestebuch-admin";

const numberFormat = new Intl.NumberFormat("de-DE");
const timeFormat = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

function formatDate(ms) {
  const date = new Date(ms);
  const dayStart = (value) => new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const days = Math.round((dayStart(new Date()) - dayStart(date)) / 86_400_000);
  const day = days === 0 ? "heute" : days === 1 ? "gestern" : dateFormat.format(date);
  return `${day}, ${timeFormat.format(date)}`;
}

function readStoredPassword() {
  try {
    return localStorage.getItem(ADMIN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function storePassword(password) {
  try {
    if (password) localStorage.setItem(ADMIN_STORAGE_KEY, password);
    else localStorage.removeItem(ADMIN_STORAGE_KEY);
  } catch {
    // Ohne Speicher muss das Passwort eben nach jedem Neuladen neu eingegeben werden.
  }
}

function buildCard() {
  const card = document.createElement("div");
  card.className = "hero-card hero-guestbook";
  card.innerHTML = `
    <div class="guestbook-head">
      <i class="hero-card-icon fa-solid fa-hand-sparkles"></i>
      <div class="guestbook-welcome">
        <span class="guestbook-title">Willkommen auf meiner Website!</span>
        <span>Du bist der <b class="guestbook-visitor">–</b> Besucher</span>
      </div>
    </div>
    <div class="guestbook-total">
      <span class="guestbook-live"><i></i>Live</span>
      <span><b class="guestbook-count">–</b> Besucher insgesamt</span>
    </div>
    <div class="guestbook-admin-bar" hidden>
      <i class="fa-solid fa-user-shield"></i><span class="guestbook-admin-status">Freigabe-Modus</span>
      <button class="guestbook-logout" type="button">Abmelden</button>
    </div>
    <div class="guestbook-view">
      <div class="guestbook-chat" aria-live="polite" tabindex="0" aria-label="Nachrichten an Max">
        <p class="guestbook-empty">Gästebuch wird geladen …</p>
      </div>
      <button class="button button--primary guestbook-open" type="button"><i class="fa-solid fa-paper-plane"></i>Nachricht an Max schreiben</button>
    </div>
    <form class="guestbook-form" hidden novalidate>
      <label class="guestbook-field">
        <span>Dein Name <small>(freiwillig)</small></span>
        <input name="name" maxlength="${MAX_NAME}" autocomplete="nickname" placeholder="Anonym">
      </label>
      <label class="guestbook-field guestbook-field--text">
        <span>Nachricht <small class="guestbook-length">0 / ${MAX_TEXT}</small></span>
        <textarea name="text" maxlength="${MAX_TEXT}" required placeholder="Schreib was Nettes …"></textarea>
      </label>
      <input class="guestbook-trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="guestbook-note"><i class="fa-solid fa-shield-heart"></i><span>Max liest jede Nachricht vorher. Nach der Freigabe ist sie hier öffentlich zu sehen. Mehr im <a href="datenschutz.html#gaestebuch">Datenschutz</a>.</span></p>
      <p class="guestbook-error" role="alert" hidden></p>
      <div class="guestbook-actions">
        <button class="button button--primary guestbook-send" type="submit"><i class="fa-solid fa-paper-plane"></i>Abschicken</button>
        <button class="button guestbook-cancel" type="button">Abbrechen</button>
      </div>
    </form>
    <form class="guestbook-form guestbook-login" hidden novalidate>
      <input type="text" name="username" value="max" autocomplete="username" hidden>
      <label class="guestbook-field">
        <span>Admin-Passwort</span>
        <input name="password" type="password" autocomplete="current-password" required>
      </label>
      <p class="guestbook-error" role="alert" hidden></p>
      <div class="guestbook-actions">
        <button class="button button--primary" type="submit"><i class="fa-solid fa-right-to-bracket"></i>Anmelden</button>
        <button class="button guestbook-cancel" type="button">Abbrechen</button>
      </div>
    </form>`;
  return card;
}

function messageElement({ id, name, text, date }, { pending = false, waiting = false, admin = false, isNew = false } = {}) {
  const item = document.createElement("div");
  item.className = `guestbook-message${pending ? " is-pending" : ""}${isNew ? " is-new" : ""}`;
  item.innerHTML = `<div class="guestbook-meta"><b></b><time></time></div><p></p>`;
  select("b", item).textContent = name || "Anonym";
  const time = select("time", item);
  time.textContent = waiting ? "wartet auf Freigabe" : formatDate(date);
  if (!waiting) time.dateTime = new Date(date).toISOString();
  select("p", item).textContent = text;

  if (admin) {
    const actions = document.createElement("div");
    actions.className = "guestbook-moderate";
    actions.innerHTML = pending
      ? `<button type="button" data-action="approve" data-id="${id}"><i class="fa-solid fa-check"></i>Freigeben</button>
         <button type="button" data-action="delete" data-id="${id}"><i class="fa-solid fa-trash"></i>Löschen</button>`
      : `<button type="button" data-action="remove" data-id="${id}" aria-label="Nachricht löschen"><i class="fa-solid fa-trash"></i></button>`;
    // Der kleine Löschknopf freigegebener Nachrichten schwebt rechts oben, dafür muss er vorne stehen.
    if (pending) item.append(actions);
    else item.prepend(actions);
  }
  return item;
}

export function initGuestbook() {
  const api = workerUrl;
  const top = select("#hero-top");
  if (!api || !top) return;

  const card = buildCard();
  top.append(card);
  top.classList.add("has-guestbook");

  const visitor = select(".guestbook-visitor", card);
  const count = select(".guestbook-count", card);
  const chat = select(".guestbook-chat", card);
  const view = select(".guestbook-view", card);
  const form = select(".guestbook-form:not(.guestbook-login)", card);
  const login = select(".guestbook-login", card);
  const adminBar = select(".guestbook-admin-bar", card);
  const adminStatus = select(".guestbook-admin-status", card);
  const nameInput = select('[name="name"]', form);
  const textInput = select('[name="text"]', form);
  const trapInput = select('[name="website"]', form);
  const length = select(".guestbook-length", form);
  const sendButton = select(".guestbook-send", form);

  let total = 0;
  let shownKey = "";
  let loaded = false;
  let approved = [];
  let adminPending = [];
  let ownPending = [];
  let password = readStoredPassword();
  const seen = new Set();

  const authHeaders = () => ({ Authorization: `Bearer ${password}` });

  const setTotal = (value) => {
    if (!Number.isFinite(value) || value <= total) return;
    const changed = total > 0;
    total = value;
    count.textContent = numberFormat.format(total);
    if (changed) restartAnimation(count, "is-bumped");
  };

  /* ---------- Chat ---------- */

  const render = (force = false) => {
    const admin = Boolean(password);
    // Eigene Nachrichten, die schon freigegeben sind (oder im Admin-Modus ohnehin zu sehen), nicht doppelt zeigen.
    const known = new Set([...approved, ...adminPending].map((message) => message.id));
    ownPending = ownPending.filter((entry) => !known.has(entry.id));

    const entries = [
      ...approved.map((message) => ({ message, key: message.id, options: { admin } })),
      ...adminPending.map((message) => ({ message, key: `a${message.id}`, options: { admin, pending: true } })),
      ...ownPending.map((message) => ({ message, key: `p${message.id}`, options: { pending: true, waiting: true } })),
    ];
    const key = `${admin}|${entries.map((entry) => entry.key).join(",")}`;
    if (key === shownKey && loaded && !force) return;
    shownKey = key;
    const first = !loaded;
    loaded = true;

    const nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < NEAR_BOTTOM_PX;
    // Nur Nachrichten, die noch nicht zu sehen waren, fliegen ein.
    chat.replaceChildren(
      ...entries.map(({ message, key: entryKey, options }) => {
        const item = messageElement(message, { ...options, isNew: !seen.has(entryKey) });
        seen.add(entryKey);
        return item;
      }),
    );
    if (!entries.length) chat.innerHTML = '<p class="guestbook-empty">Noch keine Nachrichten. Schreib die erste!</p>';
    if (nearBottom || first) {
      chat.scrollTop = chat.scrollHeight;
      // Nach dem Laden der Schrift kann der Chat noch wachsen.
      document.fonts?.ready.then(() => (chat.scrollTop = chat.scrollHeight));
    }

    adminBar.hidden = !admin;
    card.classList.toggle("is-admin", admin);
    adminStatus.textContent = adminPending.length
      ? `${adminPending.length === 1 ? "1 Nachricht wartet" : `${adminPending.length} Nachrichten warten`} auf Freigabe`
      : "Keine offenen Nachrichten";
  };

  const logout = (message) => {
    password = "";
    adminPending = [];
    storePassword("");
    render(true);
    if (message) showToast(message);
  };

  const loadPending = async () => {
    if (!password) return;
    const response = await fetch(`${api}/api/admin/messages`, { headers: authHeaders() });
    if (response.status === 401) {
      logout("Admin-Passwort stimmt nicht mehr");
      return;
    }
    if (response.ok) adminPending = (await response.json()).pending || [];
  };

  const refresh = async () => {
    if (document.hidden) return;
    try {
      const [response] = await Promise.all([fetch(`${api}/api/guestbook`), loadPending()]);
      if (!response.ok) throw new Error();
      const data = await response.json();
      setTotal(data.total);
      approved = Array.isArray(data.messages) ? data.messages : [];
      render();
    } catch {
      if (!loaded) chat.innerHTML = '<p class="guestbook-empty">Das Gästebuch ist gerade nicht erreichbar.</p>';
    }
  };

  // Jeder Aufruf und jedes Neuladen zählt als Besuch.
  fetch(`${api}/api/visit`, { method: "POST" })
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then((data) => {
      visitor.textContent = `${numberFormat.format(data.visitor)}.`;
      setTotal(data.total);
    })
    .catch(() => {});

  refresh();
  setInterval(refresh, REFRESH_MS);
  document.addEventListener("visibilitychange", refresh);

  /* ---------- Ansichten: Chat, Schreiben, Anmelden ---------- */

  const showView = (target) => {
    view.hidden = target !== view;
    form.hidden = target !== form;
    login.hidden = target !== login;
    card.classList.toggle("is-writing", target !== view);
    target.querySelectorAll(".guestbook-error").forEach((element) => (element.hidden = true));
    if (target === view) select(".guestbook-open", card).focus();
    else select("input:not([hidden]):not(.guestbook-trap), textarea", target)?.focus();
  };

  const showError = (target, message) => {
    const element = select(".guestbook-error", target);
    element.textContent = message;
    element.hidden = false;
  };

  select(".guestbook-open", card).addEventListener("click", () => {
    showView(form);
    textInput.focus();
  });
  card.querySelectorAll(".guestbook-cancel").forEach((button) => button.addEventListener("click", () => showView(view)));
  card.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && view.hidden) showView(view);
  });
  textInput.addEventListener("input", () => {
    length.textContent = `${textInput.value.length} / ${MAX_TEXT}`;
  });

  /* ---------- Nachricht schreiben ---------- */

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    const text = textInput.value.trim();
    if (text.length < MIN_TEXT) {
      showError(form, "Schreib noch ein bisschen mehr.");
      textInput.focus();
      return;
    }

    sendButton.disabled = true;
    try {
      const response = await fetch(`${api}/api/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, text, website: trapInput.value }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Das hat leider nicht geklappt.");

      if (data.id) ownPending.push({ id: data.id, name, text });
      form.reset();
      length.textContent = `0 / ${MAX_TEXT}`;
      showView(view);
      await loadPending().catch(() => {});
      render(true);
      chat.scrollTop = chat.scrollHeight;
      showToast("Danke! Max schaut sich deine Nachricht kurz an");
    } catch (failure) {
      showError(form, failure instanceof TypeError ? "Keine Verbindung zum Gästebuch, versuch es gleich nochmal." : failure.message);
    } finally {
      sendButton.disabled = false;
    }
  });

  /* ---------- Freigabe für Max ---------- */

  const openLoginIfRequested = () => {
    if (location.hash !== "#admin") return;
    history.replaceState(null, "", location.pathname + location.search);
    if (password) showToast("Du bist schon angemeldet");
    else showView(login);
    card.scrollIntoView({ block: "center" });
  };
  openLoginIfRequested();
  window.addEventListener("hashchange", openLoginIfRequested);

  login.addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = select('[name="password"]', login);
    try {
      const response = await fetch(`${api}/api/admin/messages`, { headers: { Authorization: `Bearer ${input.value}` } });
      if (response.status === 401) throw new Error("Falsches Passwort.");
      if (!response.ok) throw new Error("Das hat leider nicht geklappt.");
      password = input.value;
      storePassword(password);
      adminPending = (await response.json()).pending || [];
      login.reset();
      showView(view);
      render(true);
      showToast("Angemeldet, du kannst jetzt freigeben");
    } catch (failure) {
      showError(login, failure instanceof TypeError ? "Keine Verbindung zum Gästebuch." : failure.message);
    }
  });

  select(".guestbook-logout", card).addEventListener("click", () => logout("Abgemeldet"));

  chat.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button || !password) return;
    const { action, id } = button.dataset;
    if (action === "remove" && !confirm("Diese Nachricht von der Website löschen?")) return;

    button.closest(".guestbook-moderate").querySelectorAll("button").forEach((element) => (element.disabled = true));
    try {
      const response = await fetch(`${api}/api/admin/messages/${id}`, {
        method: action === "approve" ? "POST" : "DELETE",
        headers: authHeaders(),
      });
      if (response.status === 401) return logout("Admin-Passwort stimmt nicht mehr");
      if (!response.ok && response.status !== 404) throw new Error();
      showToast(action === "approve" ? "Freigegeben, steht jetzt auf der Website" : "Gelöscht");
    } catch {
      showToast("Das hat nicht geklappt, versuch es nochmal");
    }
    await refresh();
    render(true);
  });
}
