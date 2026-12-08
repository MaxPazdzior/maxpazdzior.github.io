import { snippets as rawSnippets } from "../data/snippets.js";
import { select, selectAll, escapeHtml, scrollToSection, restartAnimation, prefersReducedMotion } from "../utils/dom.js";
import { copyToClipboard } from "../utils/feedback.js";

const SWATCH_DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

export const snippets = rawSnippets.map((snippet) => ({
  ...snippet,
  code: snippet.code.replace(/^\n/, "").replace(/\s+$/, ""),
}));

const tabList = select("#snippet-tabs");
const codeContainer = select("#snippet-code");
const sourceElement = select("#snippet-source");
const gutter = select("#snippet-gutter");
const description = select("#snippet-description");
const counter = select("#snippet-counter");

let tabs = [];
let currentIndex = 0;

function hsvToRgb(hue, saturation, value) {
  const sector = Math.floor(hue * 6);
  const fraction = hue * 6 - sector;
  const p = value * (1 - saturation);
  const q = value * (1 - fraction * saturation);
  const t = value * (1 - (1 - fraction) * saturation);
  const channels = [
    [value, t, p],
    [q, value, p],
    [p, value, t],
    [p, q, value],
    [t, p, value],
    [value, p, q],
  ][sector % 6];
  return channels.map((channel) => Math.round(channel * 255));
}

function decadeHue(year) {
  return ((((year - 1900) / 10) * 0.083 + 0.55) % 1 + 1) % 1;
}

function renderSwatches() {
  const container = select(".color-swatches", description);
  if (!container) return;
  container.innerHTML = SWATCH_DECADES.map((year) => {
    const [red, green, blue] = hsvToRgb(decadeHue(year), 0.68, 0.66);
    return `<div style="background:rgb(${red},${green},${blue})">${String(year).slice(2)}er</div>`;
  }).join("");
}

function highlightCode(snippet) {
  if (!window.hljs) return escapeHtml(snippet.code);
  try {
    return window.hljs.highlight(snippet.code, { language: snippet.lang, ignoreIllegals: true }).value;
  } catch {
    return escapeHtml(snippet.code);
  }
}

function showSnippet(index, moveFocus = false) {
  currentIndex = (index + snippets.length) % snippets.length;
  const snippet = snippets[currentIndex];

  tabs.forEach((tab, tabIndex) => {
    const isSelected = tabIndex === currentIndex;
    tab.setAttribute("aria-selected", isSelected);
    tab.tabIndex = isSelected ? 0 : -1;
  });

  sourceElement.innerHTML = highlightCode(snippet);
  gutter.textContent = snippet.code
    .split("\n")
    .map((_, lineIndex) => lineIndex + 1)
    .join("\n");
  description.innerHTML = snippet.info;
  if (snippet.id === "cards") renderSwatches();
  counter.textContent = `${currentIndex + 1} / ${snippets.length}`;

  codeContainer.scrollTop = 0;
  codeContainer.scrollLeft = 0;
  restartAnimation(codeContainer, "is-swapping");
  restartAnimation(description, "is-swapping");

  const activeTab = tabs[currentIndex];
  tabList.scrollTo({ left: Math.max(0, activeTab.offsetLeft - 24), behavior: prefersReducedMotion ? "auto" : "smooth" });
  if (moveFocus) activeTab.focus();
}

export function openSnippet(id) {
  const index = snippets.findIndex((snippet) => snippet.id === id);
  if (index >= 0) showSnippet(index);
  scrollToSection("#code");
}

export function showRandomSnippet() {
  openSnippet(snippets[Math.floor(Math.random() * snippets.length)].id);
}

function renderTabs() {
  tabList.innerHTML = snippets
    .map(
      (snippet, index) =>
        `<button class="snippet-tab" type="button" role="tab" id="tab-${snippet.id}" aria-selected="false" data-index="${index}"><i class="${snippet.icon}"></i>${escapeHtml(snippet.file)}</button>`,
    )
    .join("");
  tabs = selectAll(".snippet-tab", tabList);
}

export function initSnippetViewer() {
  renderTabs();

  tabList.addEventListener("click", (event) => {
    const tab = event.target.closest(".snippet-tab");
    if (tab) showSnippet(Number(tab.dataset.index));
  });
  tabList.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      showSnippet(currentIndex + 1, true);
      event.preventDefault();
    }
    if (event.key === "ArrowLeft") {
      showSnippet(currentIndex - 1, true);
      event.preventDefault();
    }
  });

  select("#snippet-previous").addEventListener("click", () => showSnippet(currentIndex - 1));
  select("#snippet-next").addEventListener("click", () => showSnippet(currentIndex + 1));
  select("#snippet-copy").addEventListener("click", () => {
    const snippet = snippets[currentIndex];
    copyToClipboard(snippet.code, `${snippet.file} kopiert`);
  });
  selectAll(".code-link").forEach((button) => {
    button.addEventListener("click", () => openSnippet(button.dataset.snippet));
  });

  showSnippet(0);
}
