import { heroProfile } from "../data/profile.js";
import { select, escapeHtml, prefersReducedMotion } from "../utils/dom.js";

const TYPING_START_DELAY_MS = 650;
const CHARACTERS_PER_STEP = 2;

const token = (type, text) => ({ type, text });

function valueTokens(value) {
  if (typeof value === "number") return [token("number", String(value))];
  if (Array.isArray(value)) {
    const items = value.flatMap((item, index) => [
      ...(index > 0 ? [token("punctuation", ", ")] : []),
      token("string", `"${item}"`),
    ]);
    return [token("punctuation", "["), ...items, token("punctuation", "]")];
  }
  return [token("string", `"${value}"`)];
}

function buildCodeLines(profile) {
  const propertyLines = Object.entries(profile).map(([key, value]) => [
    token("property", `  ${key}`),
    token("punctuation", ": "),
    ...valueTokens(value),
    token("punctuation", ","),
  ]);

  return [
    [token("keyword", "const "), token("variable", "dropzz"), token("punctuation", " = {")],
    ...propertyLines,
    [token("punctuation", "};")],
    [],
    [token("keyword", "export default "), token("variable", "dropzz"), token("punctuation", ";")],
  ];
}

const codeLines = buildCodeLines(heroProfile);
const lineLength = (line) => line.reduce((sum, part) => sum + part.text.length, 0);
const totalCharacters = codeLines.reduce((sum, line) => sum + lineLength(line) + 1, 0);

const codeElement = select("#profile-code");
const positionElement = select("#cursor-position");
const cursorHtml = '<span class="typing-cursor"></span>';

function renderCode(visibleCharacters) {
  let remaining = visibleCharacters;
  let html = "";
  let cursorLine = 1;
  let cursorColumn = 1;

  for (let index = 0; index < codeLines.length; index++) {
    const line = codeLines[index];
    const isLastLine = index === codeLines.length - 1;
    let lineHtml = "";
    let typedInLine = 0;

    for (const part of line) {
      if (remaining <= 0) break;
      const visibleText = part.text.slice(0, remaining);
      remaining -= visibleText.length;
      typedInLine += visibleText.length;
      lineHtml += `<span class="token-${part.type}">${escapeHtml(visibleText)}</span>`;
    }

    const lineFinished = remaining > 0;
    const showCursor = !lineFinished || isLastLine;
    html += `<div class="code-line"><span class="line-number">${index + 1}</span><span>${lineHtml}${showCursor ? cursorHtml : ""}</span></div>`;

    cursorLine = index + 1;
    cursorColumn = typedInLine + 1;
    if (!lineFinished) break;
    remaining -= 1;
  }

  codeElement.innerHTML = html;
  positionElement.textContent = `Ln ${cursorLine}, Col ${cursorColumn}`;
}

export function startHeroEditor(onFinished) {
  if (prefersReducedMotion) {
    renderCode(totalCharacters);
    onFinished();
    return;
  }

  let visibleCharacters = 0;
  renderCode(0);

  const typeNextStep = () => {
    visibleCharacters = Math.min(visibleCharacters + CHARACTERS_PER_STEP, totalCharacters);
    renderCode(visibleCharacters);
    if (visibleCharacters < totalCharacters) {
      setTimeout(typeNextStep, 16 + Math.random() * 22);
    } else {
      onFinished();
    }
  };
  setTimeout(typeNextStep, TYPING_START_DELAY_MS);
}
