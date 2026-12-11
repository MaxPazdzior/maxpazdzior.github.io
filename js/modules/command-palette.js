import { accounts } from "../data/profile.js";
import { select, escapeHtml, scrollToSection } from "../utils/dom.js";
import { copyToClipboard } from "../utils/feedback.js";
import { snippets, openSnippet, showRandomSnippet } from "./snippet-viewer.js";
import { openGallery, isLightboxOpen } from "./lightbox.js";
import { focusTerminal, runTerminalCommand } from "./terminal.js";

const TERMINAL_FOCUS_DELAY_MS = 600;

const palette = select("#palette");
const input = select("#palette-input");
const list = select("#palette-list");

const section = (title, icon, target) => ({ title, kind: "Abschnitt", icon, run: () => scrollToSection(target) });
const gallery = (title, name) => ({ title: `Screenshots: ${title}`, kind: "Bilder", icon: "fa-regular fa-images", run: () => openGallery(name) });

const actions = [
  section("Über mich", "fa-solid fa-user", "#ueber"),
  section("Umschulung", "fa-solid fa-graduation-cap", "#umschulung"),
  section("LEK-Tracker und Noten", "fa-solid fa-clipboard-check", "#lek"),
  section("Projekte", "fa-solid fa-folder-open", "#projekte"),
  section("Code-Schnipsel", "fa-solid fa-file-code", "#code"),
  section("Werkzeugkiste", "fa-solid fa-toolbox", "#tools"),
  section("Kontakt", "fa-solid fa-paper-plane", "#kontakt"),
  section("Hobbys und Rainbow Six", "fa-solid fa-gamepad", "#ueber"),
  gallery("Game Library", "gameLibrary"),
  gallery("Retalhos de Portugal", "retalhos"),
  gallery("DropzZ Bot", "bot"),
  ...snippets.map((snippet) => ({
    title: `Code: ${snippet.file}`,
    kind: "Datei",
    icon: snippet.icon,
    run: () => openSnippet(snippet.id),
  })),
  { title: "Zufälliger Code-Schnipsel", kind: "Aktion", icon: "fa-solid fa-shuffle", run: showRandomSnippet },
  {
    title: "Discord-Name kopieren",
    kind: "Aktion",
    icon: "fa-brands fa-discord",
    run: () => copyToClipboard(accounts.discord, "Discord-Name kopiert"),
  },
  {
    title: "Terminal benutzen",
    kind: "Aktion",
    icon: "fa-solid fa-terminal",
    run: () => {
      scrollToSection("#top");
      setTimeout(focusTerminal, TERMINAL_FOCUS_DELAY_MS);
    },
  },
  {
    title: "Snake spielen",
    kind: "Spiel",
    icon: "fa-solid fa-worm",
    run: () => {
      scrollToSection("#top");
      setTimeout(() => runTerminalCommand("snake"), TERMINAL_FOCUS_DELAY_MS);
    },
  },
  { title: "Nach oben", kind: "Aktion", icon: "fa-solid fa-arrow-up", run: () => scrollToSection("#top") },
];

let visibleActions = [];
let selectedIndex = 0;
let focusBeforeOpen = null;

function isPaletteOpen() {
  return palette.classList.contains("is-open");
}

function render() {
  const query = input.value.trim().toLowerCase();
  visibleActions = actions.filter((action) => action.title.toLowerCase().includes(query));
  selectedIndex = Math.max(0, Math.min(selectedIndex, visibleActions.length - 1));

  list.innerHTML = visibleActions.length
    ? visibleActions
        .map((action, index) => {
          const isSelected = index === selectedIndex;
          return `<li role="option" data-index="${index}" class="${isSelected ? "is-selected" : ""}" aria-selected="${isSelected}"><i class="${action.icon}"></i><span>${escapeHtml(action.title)}</span><small>${action.kind}</small></li>`;
        })
        .join("")
    : '<li class="palette-empty">Nichts gefunden</li>';

  const selected = select(".is-selected", list);
  if (selected) selected.scrollIntoView({ block: "nearest" });
}

function openPalette() {
  focusBeforeOpen = document.activeElement;
  palette.classList.add("is-open");
  input.value = "";
  selectedIndex = 0;
  render();
  input.focus();
}

function closePalette() {
  palette.classList.remove("is-open");
  if (focusBeforeOpen && focusBeforeOpen.focus) focusBeforeOpen.focus({ preventScroll: true });
}

function runAction(index) {
  const action = visibleActions[index];
  if (!action) return;
  palette.classList.remove("is-open");
  action.run();
}

function handleInputKeydown(event) {
  if (event.key === "ArrowDown") {
    selectedIndex = Math.min(selectedIndex + 1, visibleActions.length - 1);
    render();
    event.preventDefault();
  } else if (event.key === "ArrowUp") {
    selectedIndex = Math.max(selectedIndex - 1, 0);
    render();
    event.preventDefault();
  } else if (event.key === "Enter") {
    runAction(selectedIndex);
    event.preventDefault();
  }
}

function handleGlobalKeydown(event) {
  if (isLightboxOpen()) return;
  const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
  if (isShortcut) {
    event.preventDefault();
    if (isPaletteOpen()) closePalette();
    else openPalette();
  } else if (event.key === "Escape" && isPaletteOpen()) {
    closePalette();
  }
}

function showPlatformShortcut() {
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || "");
  if (isMac) select("#palette-shortcut").textContent = "⌘K";
}

export function initCommandPalette() {
  showPlatformShortcut();

  select("#palette-button").addEventListener("click", openPalette);
  input.addEventListener("input", () => {
    selectedIndex = 0;
    render();
  });
  input.addEventListener("keydown", handleInputKeydown);

  list.addEventListener("click", (event) => {
    const item = event.target.closest("li[data-index]");
    if (item) runAction(Number(item.dataset.index));
  });
  list.addEventListener("mousemove", (event) => {
    const item = event.target.closest("li[data-index]");
    if (item && Number(item.dataset.index) !== selectedIndex) {
      selectedIndex = Number(item.dataset.index);
      render();
    }
  });
  palette.addEventListener("click", (event) => {
    if (event.target === palette) closePalette();
  });

  addEventListener("keydown", handleGlobalKeydown);
}
