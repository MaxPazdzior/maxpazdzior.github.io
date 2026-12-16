import { select, selectAll, prefersReducedMotion } from "../utils/dom.js";

// Winterzeit: Dezember, Januar, Februar. Zum Testen: ?winter=an oder ?winter=aus
const WINTER_MONTHS = [11, 0, 1];

const SURFACE_SELECTOR = [
  ".live-status",
  ".hero-card",
  ".editor",
  ".stat",
  ".facts",
  ".hobby",
  ".game-feature",
  ".metric",
  ".project-card",
  ".lek-list",
  ".goal",
  ".toolbox",
  ".contact-card",
].join(",");

const COLUMN_WIDTH = 3;
const PILE_INSET = 10;
const PILE_MAX = 18;
const PILE_SLOPE = 1.4;
// Seitlicher Rand der Haufen-Canvas: Platz für die Arme der Schneemänner.
const PILE_PAD = 44;
const PILE_BASE = PILE_MAX + 6;
const BRUSH_RADIUS = 24;
const CURSOR_PUSH_RADIUS = 90;
const SPRITE_SIZE = 96;
const MAX_PUFFS = 500;

// Lichterkette: Die Aufhängepunkte liegen knapp über der Unterkante der Navigation,
// so verschwindet das Kabel dahinter (abgeschnitten über .light-string).
const LIGHTS_HEIGHT = 56;
const STRAND_TOP = -3;
const BULB_GLASS = "M-1.6 4.4C-2 6-3.3 7-3.3 9.4a3.3 3.3 0 0 0 6.6 0C3.3 7 2 6 1.6 4.4z";

// Schneebälle und Schneemänner
const BALL_START = 5;
const BALL_MAX = 22;
const ROLL_PICKUP = 0.1;
const ROLL_GROWTH = 1.6;
const GRAB_MIN_SNOW = 0.8;
const MAX_SNOW_OBJECTS = 40;
const GRAVITY = 1500;
const SCARF_COLORS = ["#e0303c", "#2f80ed", "#1fa463", "#f2994a", "#b65cff"];
const COAL = "#1d2127";

const random = (min, max) => min + Math.random() * (max - min);

export function isWinterSeason(date = new Date()) {
  const override = new URLSearchParams(location.search).get("winter");
  if (override === "an" || override === "1") return true;
  if (override === "aus" || override === "0") return false;
  return WINTER_MONTHS.includes(date.getMonth());
}

export function initWinterTheme() {
  document.documentElement.classList.add("winter");
  addAurora();
  addSantaHat();
  addLightString();
  if (!prefersReducedMotion) startSnow();
}

/* ---------- Nordlichter ---------- */

function addAurora() {
  const aurora = document.createElement("div");
  aurora.className = "aurora";
  aurora.setAttribute("aria-hidden", "true");
  aurora.innerHTML = "<i></i><i></i><i></i><i></i>";
  document.body.prepend(aurora);
}

/* ---------- Weihnachtsmütze ---------- */

const SANTA_HAT = `
<svg class="santa-hat" viewBox="0 0 64 54" aria-hidden="true">
  <defs>
    <linearGradient id="hat-red" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff5a5f"/><stop offset="0.55" stop-color="#e0202e"/><stop offset="1" stop-color="#9c0f1c"/>
    </linearGradient>
    <radialGradient id="hat-fur" cx="0.35" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#eef3f8"/><stop offset="1" stop-color="#c7d3e0"/>
    </radialGradient>
  </defs>
  <path d="M9 41 C 8 25, 19 9, 37 6 C 50 4, 59 12, 59 25 L 53.5 25.5 C 53 18, 47 14.5, 41 16.5 C 47 23, 51 32, 54 41 Z" fill="url(#hat-red)"/>
  <path d="M41 16.5 C 47 23, 51 32, 54 41 L 46 41 C 45 31, 43 23, 41 16.5 Z" fill="#000" opacity="0.18"/>
  <path d="M17 30 C 21 19, 28 12, 37 9" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2.2" stroke-linecap="round"/>
  <g fill="url(#hat-fur)">
    <rect x="4" y="37" width="54" height="12" rx="6"/>
    <circle cx="9" cy="38.5" r="4"/><circle cx="17" cy="37.2" r="4"/><circle cx="25" cy="37.6" r="4"/>
    <circle cx="33" cy="37" r="4"/><circle cx="41" cy="37.6" r="4"/><circle cx="49" cy="37.2" r="4"/><circle cx="55" cy="39" r="3.6"/>
    <circle cx="9" cy="47.5" r="3.4"/><circle cx="21" cy="48.6" r="3.4"/><circle cx="34" cy="48.4" r="3.4"/><circle cx="47" cy="48.6" r="3.4"/>
  </g>
  <g class="santa-hat-pompom" fill="url(#hat-fur)">
    <circle cx="57" cy="28" r="6.4"/><circle cx="53.5" cy="25" r="3"/><circle cx="60.5" cy="25" r="3"/><circle cx="57" cy="33" r="3"/>
  </g>
</svg>`;

function addSantaHat() {
  const logo = select(".brand img");
  if (!logo) return;
  const wrapper = document.createElement("span");
  wrapper.className = "brand-logo";
  logo.replaceWith(wrapper);
  wrapper.append(logo);
  wrapper.insertAdjacentHTML("beforeend", SANTA_HAT);
}

/* ---------- Lichterkette ---------- */

function addLightString() {
  const nav = select(".site-nav");
  if (!nav) return;
  const holder = document.createElement("div");
  holder.className = "light-string";
  holder.setAttribute("aria-hidden", "true");
  nav.append(holder);

  let renderedWidth = 0;
  const render = () => {
    const width = nav.clientWidth;
    if (width === renderedWidth) return;
    renderedWidth = width;
    holder.innerHTML = buildLightString(width);
  };
  render();
  addEventListener("resize", render, { passive: true });
}

/** Zufallszahlen mit festem Startwert, damit die Kette bei jeder Fenstergröße gleich aussieht. */
function seededRandom(seed) {
  let state = seed;
  return (min, max) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}

/** Ein Strang: ungleich breite Bögen, an denen die Birnen senkrecht nach unten hängen. */
function buildStrand(width, { seed, spanWidth, sag, spacing, bulb }) {
  const rand = seededRandom(seed);
  const weights = Array.from({ length: Math.max(2, Math.round(width / spanWidth)) }, () => rand(0.72, 1.28));
  const unit = width / weights.reduce((sum, weight) => sum + weight, 0);
  let x = 0;
  let wire = `M0 ${STRAND_TOP}`;
  let bulbs = "";

  for (const weight of weights) {
    const length = weight * unit;
    // Breite Bögen hängen tiefer durch als schmale.
    const depth = length * sag * rand(0.85, 1.15);
    wire += `Q${(x + length / 2).toFixed(1)} ${(STRAND_TOP + depth * 2).toFixed(1)} ${(x + length).toFixed(1)} ${STRAND_TOP}`;

    const count = Math.max(2, Math.round(length / spacing));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5 + rand(-0.14, 0.14)) / count;
      const y = STRAND_TOP + 4 * depth * t * (1 - t);
      const transform = `translate(${(x + length * t).toFixed(1)} ${y.toFixed(1)}) rotate(${rand(-7, 7).toFixed(1)})`;
      // Die meisten Birnen leuchten ruhig, nur einzelne flackern sichtbar.
      const low = rand(0, 1) < 0.2 ? rand(0.35, 0.55) : rand(0.8, 0.92);
      const style = `--low:${low.toFixed(2)};--duration:${rand(3.5, 8).toFixed(2)}s;--delay:${(-rand(0, 8)).toFixed(2)}s`;
      bulbs += `<g transform="${transform}">${bulb(style)}</g>`;
    }
    x += length;
  }
  return { wire, bulbs };
}

function buildLightString(width) {
  const front = buildStrand(width, {
    seed: 24,
    spanWidth: 250,
    sag: 0.075,
    spacing: 40,
    bulb: (style) => `
      <path d="M-1.9 0h3.8l-.3 4.6h-3.2z" fill="#14181c"/>
      <path d="M-1.9 1.6h3.8M-1.8 3.1h3.6" stroke="#4a535d" stroke-width=".5"/>
      <path d="${BULB_GLASS}" fill="#6b4a22"/>
      <g class="bulb-light" style="${style}">
        <circle cy="9" r="17" fill="url(#bulb-halo)"/>
        <path d="${BULB_GLASS}" fill="url(#bulb-glass)"/>
      </g>`,
  });
  // Zweiter Strang weiter hinten: kleiner, dunkler und unscharf (siehe .light-string-back)
  const back = buildStrand(width, {
    seed: 7,
    spanWidth: 330,
    sag: 0.03,
    spacing: 31,
    bulb: (style) => `<circle class="bulb-light" style="${style}" cy="2.5" r="1.7" fill="#ffc36b"/>`,
  });

  return `<svg width="${width}" height="${LIGHTS_HEIGHT}" viewBox="0 0 ${width} ${LIGHTS_HEIGHT}">
    <defs>
      <radialGradient id="bulb-halo">
        <stop offset="0" stop-color="#ffc56e" stop-opacity=".6"/>
        <stop offset=".3" stop-color="#ffae4a" stop-opacity=".22"/>
        <stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="bulb-glass" cx=".5" cy=".52" r=".62">
        <stop offset="0" stop-color="#fffdf5"/>
        <stop offset=".4" stop-color="#ffe9b8"/>
        <stop offset="1" stop-color="#f2a33c"/>
      </radialGradient>
    </defs>
    <g class="light-string-back">
      <path d="${back.wire}" fill="none" stroke="#0b0e11" stroke-width="1"/>
      ${back.bulbs}
    </g>
    <path d="${front.wire}" fill="none" stroke="#0b0e11" stroke-width="2"/>
    <path d="${front.wire}" fill="none" stroke="#2b3239" stroke-width=".9" stroke-dasharray="3 1.4"/>
    ${front.bulbs}
  </svg>`;
}
/* ---------- Schnee ---------- */

function createCrystalSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE_SIZE;
  const g = canvas.getContext("2d");
  const radius = SPRITE_SIZE * 0.4;
  const branchCount = 2 + Math.floor(Math.random() * 3);
  const branches = Array.from({ length: branchCount }, (_, i) => ({
    position: 0.28 + ((i + random(0.2, 0.8)) / branchCount) * 0.58,
    length: random(0.14, 0.36) * radius * (1 - i * 0.12),
    angle: random(0.85, 1.15),
  }));
  const tip = Math.random();
  const core = radius * random(0.12, 0.22);

  g.translate(SPRITE_SIZE / 2, SPRITE_SIZE / 2);
  g.strokeStyle = "#ffffff";
  g.lineCap = "round";
  g.lineJoin = "round";
  g.shadowColor = "rgba(170, 215, 255, 0.95)";
  g.shadowBlur = 5;

  for (let arm = 0; arm < 6; arm++) {
    g.save();
    g.rotate((arm * Math.PI) / 3);
    g.lineWidth = radius * 0.075;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -radius);
    g.stroke();

    g.lineWidth = radius * 0.05;
    for (const branch of branches) {
      const y = -branch.position * radius;
      const bx = Math.sin(branch.angle) * branch.length;
      const by = Math.cos(branch.angle) * branch.length;
      g.beginPath();
      g.moveTo(-bx, y - by);
      g.lineTo(0, y);
      g.lineTo(bx, y - by);
      g.stroke();
    }

    if (tip < 0.4) {
      g.lineWidth = radius * 0.04;
      g.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = (k * Math.PI) / 3;
        g[k ? "lineTo" : "moveTo"](Math.sin(a) * radius * 0.09, -radius + Math.cos(a) * radius * 0.09);
      }
      g.stroke();
    } else if (tip < 0.75) {
      g.lineWidth = radius * 0.04;
      g.beginPath();
      g.moveTo(-radius * 0.08, -radius * 1.06);
      g.lineTo(0, -radius * 0.94);
      g.lineTo(radius * 0.08, -radius * 1.06);
      g.stroke();
    }
    g.restore();
  }

  g.beginPath();
  for (let k = 0; k <= 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    g[k ? "lineTo" : "moveTo"](Math.cos(a) * core, Math.sin(a) * core);
  }
  g.fillStyle = "rgba(225, 240, 255, 0.45)";
  g.fill();
  g.lineWidth = radius * 0.045;
  g.stroke();
  return canvas;
}

function createSoftSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const g = canvas.getContext("2d");
  const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(235,245,255,0.75)");
  gradient.addColorStop(1, "rgba(220,235,255,0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 32, 32);
  return canvas;
}

function resample(heights, length) {
  const result = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    result[i] = heights[Math.round((i / (length - 1)) * (heights.length - 1))];
  }
  return result;
}

function seedPile(length) {
  const heights = new Float32Array(length);
  const phaseA = random(0, 10);
  const phaseB = random(0, 10);
  for (let i = 0; i < length; i++) {
    const wave = 2.4 * Math.sin(i * 0.11 + phaseA) + 1.3 * Math.sin(i * 0.37 + phaseB);
    heights[i] = Math.max(0, 6 + wave + random(0, 0.6));
  }
  return heights;
}

function pileCap(index, length, step) {
  const distance = Math.min(index, length - 1 - index) * step;
  return Math.min(PILE_MAX, 1 + distance * 0.75);
}

function settlePile(heights, step) {
  let moved = false;
  for (let i = 0; i < heights.length - 1; i++) {
    const difference = heights[i] - heights[i + 1];
    const excess = Math.abs(difference) - PILE_SLOPE;
    if (excess > 0) {
      const amount = excess * 0.3 * Math.sign(difference);
      heights[i] -= amount;
      heights[i + 1] += amount;
      if (excess > 0.05) moved = true;
    }
  }
  for (let i = 0; i < heights.length; i++) {
    const cap = pileCap(i, heights.length, step);
    if (heights[i] > cap) heights[i] = cap;
  }
  return moved;
}

/* ---------- Schneebälle und Schneemänner zeichnen ---------- */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function snowmanHeight(man) {
  return man.body * 1.65 + man.head * 2.6;
}

function objectHeight(object) {
  return object.type === "ball" ? object.r * 1.85 + 2 : snowmanHeight(object) + 10;
}

function drawShadow(g, x, ground, radius) {
  g.fillStyle = "rgba(80, 110, 150, 0.28)";
  g.beginPath();
  g.ellipse(x, ground + 1, radius * 0.95, Math.max(1, radius * 0.18), 0, 0, Math.PI * 2);
  g.fill();
}

function drawBall(g, x, y, r, rotation) {
  g.save();
  g.translate(x, y);
  const gradient = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.6, "#eef5fc");
  gradient.addColorStop(1, "#b4c8de");
  g.fillStyle = gradient;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();

  // Ein paar Klumpen, die beim Rollen mitdrehen
  g.rotate(rotation);
  g.fillStyle = "rgba(150, 178, 210, 0.35)";
  for (let k = 0; k < 5; k++) {
    const angle = k * 1.3;
    const distance = r * (0.3 + 0.14 * (k % 3));
    g.beginPath();
    g.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, r * 0.08 + 0.5, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawSnowman(g, x, ground, man, time) {
  const { body, head, flip } = man;
  const age = time - man.born;
  const sinceWobble = time - man.wobble;
  const wobble = sinceWobble < 2.5 ? Math.sin(sinceWobble * 13) * 0.16 * Math.exp(-sinceWobble * 2.4) : 0;
  const squash = age < 1.2 ? 0.14 * Math.sin(age * 16) * Math.exp(-age * 5) : 0;
  const show = clamp((age - 0.08) / 0.3, 0, 1);
  const bodyY = -body * 0.85;
  const headY = bodyY - body * 0.8 - head * 0.78;
  const baseAlpha = g.globalAlpha;

  drawShadow(g, x, ground, body);
  g.save();
  g.translate(x, ground);
  g.rotate(wobble);
  g.scale(1 + squash, 1 - squash);

  // Arme aus Ästen, hinter dem Körper
  g.globalAlpha = baseAlpha * show;
  g.strokeStyle = "#6b4a2b";
  g.lineCap = "round";
  g.lineWidth = Math.max(1.2, body * 0.075);
  for (const side of [-1, 1]) {
    const startX = side * body * 0.55;
    const startY = bodyY - body * 0.3;
    const endX = side * body * 1.5;
    const endY = bodyY - body * (side === flip ? 0.95 : 0.5);
    const twigX = startX + (endX - startX) * 0.7;
    const twigY = startY + (endY - startY) * 0.7;
    g.beginPath();
    g.moveTo(startX, startY);
    g.lineTo(endX, endY);
    g.moveTo(twigX, twigY);
    g.lineTo(twigX + side * body * 0.2, twigY - body * 0.3);
    g.stroke();
  }
  g.globalAlpha = baseAlpha;

  drawBall(g, 0, bodyY, body, man.rotation);
  drawBall(g, 0, headY, head, man.rotation + 1);
  g.globalAlpha = baseAlpha * show;

  // Knöpfe
  g.fillStyle = COAL;
  for (const k of [-0.42, -0.08, 0.26]) {
    g.beginPath();
    g.arc(0, bodyY + body * k, Math.max(0.9, body * 0.075), 0, Math.PI * 2);
    g.fill();
  }

  // Schal mit herabhängendem Ende
  const scarfY = headY + head * 0.74;
  g.fillStyle = man.scarf;
  g.beginPath();
  g.ellipse(0, scarfY, head * 0.98, Math.max(1.4, head * 0.2), 0, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.translate(-flip * head * 0.45, scarfY);
  g.rotate(-flip * 0.2);
  g.fillRect(-head * 0.16, 0, head * 0.32, head * 0.95);
  g.fillStyle = "rgba(255, 255, 255, 0.75)";
  g.fillRect(-head * 0.16, head * 0.3, head * 0.32, head * 0.09);
  g.fillRect(-head * 0.16, head * 0.58, head * 0.32, head * 0.09);
  g.restore();

  // Augen und Mund aus Kohle
  g.fillStyle = COAL;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.arc(side * head * 0.32 + flip * head * 0.08, headY - head * 0.2, Math.max(0.9, head * 0.1), 0, Math.PI * 2);
    g.fill();
  }
  for (let k = 0; k < 5; k++) {
    const angle = Math.PI * (0.3 + k * 0.1);
    g.beginPath();
    g.arc(
      Math.cos(angle) * head * 0.46 + flip * head * 0.06,
      headY + Math.sin(angle) * head * 0.42 - head * 0.04,
      Math.max(0.6, head * 0.055),
      0,
      Math.PI * 2,
    );
    g.fill();
  }

  // Karottennase
  const noseX = flip * head * 0.05;
  const noseY = headY + head * 0.04;
  g.fillStyle = "#ff8a2a";
  g.beginPath();
  g.moveTo(noseX, noseY - head * 0.11);
  g.lineTo(noseX + flip * head * 0.85, noseY + head * 0.06);
  g.lineTo(noseX, noseY + head * 0.12);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(150, 65, 10, 0.55)";
  g.lineWidth = Math.max(0.5, head * 0.035);
  g.beginPath();
  for (const k of [0.3, 0.55]) {
    g.moveTo(noseX + flip * head * 0.85 * k, noseY - head * 0.08 * (1 - k));
    g.lineTo(noseX + flip * head * 0.85 * k, noseY + head * 0.06 + head * 0.04 * (1 - k));
  }
  g.stroke();

  // Zylinder, leicht schief, mit etwas Schnee obendrauf
  const crownWidth = head * 1.0;
  const crownHeight = head * 0.95;
  g.save();
  g.translate(0, headY - head * 0.72);
  g.rotate(-flip * 0.14);
  g.fillStyle = "#1b1e24";
  g.fillRect(-crownWidth / 2, -crownHeight, crownWidth, crownHeight);
  g.fillStyle = man.scarf;
  g.fillRect(-crownWidth / 2, -crownHeight * 0.34, crownWidth, crownHeight * 0.2);
  g.fillStyle = "rgba(255, 255, 255, 0.12)";
  g.fillRect(-crownWidth * 0.38, -crownHeight, crownWidth * 0.12, crownHeight * 0.66);
  g.fillStyle = "#1b1e24";
  g.beginPath();
  g.ellipse(0, 0, head * 0.78, Math.max(1.6, head * 0.16), 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f3f8fd";
  g.beginPath();
  g.ellipse(0, -crownHeight, crownWidth * 0.52, Math.max(1.2, head * 0.12), 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  g.restore();
  g.globalAlpha = baseAlpha;
}

function startSnow() {
  const canvas = document.createElement("canvas");
  canvas.className = "snow-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const nav = select(".site-nav");

  const crystalSprites = Array.from({ length: 10 }, createCrystalSprite);
  const softSprite = createSoftSprite();
  // Die Haufen liegen in eigenen Canvas-Elementen, die absolut im Dokument sitzen.
  // So scrollen sie nativ mit den Karten mit, statt per JS einen Frame hinterherzuhinken.
  const pileLayer = document.createElement("div");
  pileLayer.className = "snow-piles";
  pileLayer.setAttribute("aria-hidden", "true");
  document.body.append(pileLayer);

  const surfaces = selectAll(SURFACE_SELECTOR).map((element, index) => ({
    element,
    index,
    revealed: false,
    heights: null,
    alpha: 0,
    dirty: true,
    rect: null,
    left: 0,
    step: COLUMN_WIDTH,
    canvas: null,
    ctx: null,
    cssWidth: 0,
    cssHeight: 0,
    padLeft: PILE_PAD,
    padRight: PILE_PAD,
    base: PILE_BASE,
    needsDraw: true,
    docX: NaN,
    docY: NaN,
    shown: false,
    objects: [],
  }));
  const flakes = [];
  const puffs = [];
  const fallingBalls = [];
  const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, active: false, time: 0 };
  const root = document.documentElement;
  const isTouchDevice = matchMedia("(pointer: coarse)").matches;
  let held = null;
  let suppressNextClick = false;
  let cursorState = "";

  let width = 0;
  let height = 0;
  let dpr = 1;
  let visibleSurfaces = [];
  let navBottom = 0;
  let viewportWidth = root.clientWidth;

  function createFlake(spreadOverScreen) {
    const roll = Math.random();
    const layer = roll < 0.52 ? 0 : roll < 0.86 ? 1 : 2;
    const size = layer === 0 ? random(1.6, 3.4) : layer === 1 ? random(9, 15) : random(18, 32);
    return {
      layer,
      size,
      x: random(-20, width + 20),
      y: spreadOverScreen ? random(-20, height) : random(-60, -20),
      previousY: 0,
      speed: layer === 0 ? random(16, 30) : layer === 1 ? random(32, 55) : random(55, 90),
      sway: random(6, 22) * (layer + 1) * 0.6,
      swaySpeed: random(0.4, 1.2),
      phase: random(0, Math.PI * 2),
      rotation: random(0, Math.PI * 2),
      spin: random(-0.9, 0.9),
      flip: random(0, Math.PI * 2),
      flipSpeed: random(0.6, 1.8),
      alpha: layer === 0 ? random(0.3, 0.6) : layer === 1 ? random(0.75, 0.92) : random(0.88, 1),
      sprite: layer === 0 ? softSprite : crystalSprites[Math.floor(Math.random() * crystalSprites.length)],
      lands: layer > 0 && Math.random() < (layer === 1 ? 0.45 : 0.6),
      vx: 0,
      vy: 0,
    };
  }

  let canvasWidth = 0;
  let canvasHeight = 0;
  let canvasDpr = 0;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    // Auf dem Handy ändert sich die Höhe beim Ein-/Ausblenden der Adressleiste ständig.
    // Den Puffer daher gleich so hoch wie den ganzen Bildschirm anlegen und nur neu anlegen,
    // wenn er wirklich zu klein ist – ein neu angelegtes Canvas blitzt auf dem Handy schwarz auf.
    const neededHeight = isTouchDevice ? Math.max(height, screen.height || 0) : height;
    if (width !== canvasWidth || neededHeight > canvasHeight || dpr !== canvasDpr) {
      const sameWidth = width === canvasWidth;
      // Die Haufen-Canvas hängen nur von der Pixeldichte ab, nicht von der Fenstergröße.
      if (dpr !== canvasDpr) for (const surface of surfaces) surface.cssWidth = 0;
      canvasWidth = width;
      canvasHeight = sameWidth ? Math.max(neededHeight, canvasHeight) : neededHeight;
      canvasDpr = dpr;
      canvas.width = Math.round(canvasWidth * dpr);
      canvas.height = Math.round(canvasHeight * dpr);
      canvas.style.width = `${canvasWidth}px`;
      canvas.style.height = `${canvasHeight}px`;
    }
    const target = Math.round(Math.min(260, Math.max(70, (width * height) / 6500)));
    while (flakes.length < target) flakes.push(createFlake(true));
    flakes.length = target;
  }

  function columnAt(surface, x) {
    const index = Math.round((x - surface.left) / surface.step);
    return index >= 0 && index < surface.heights.length ? index : -1;
  }

  function landFlake(surface, flake) {
    const heights = surface.heights;
    const center = columnAt(surface, flake.x);
    if (center < 0) return false;
    const reach = Math.max(1, Math.round(flake.size / (COLUMN_WIDTH * 1.4)));
    const volume = flake.size * 0.8;
    let weightSum = 0;
    for (let k = -reach; k <= reach; k++) weightSum += reach + 1 - Math.abs(k);
    for (let k = -reach; k <= reach; k++) {
      const i = center + k;
      if (i < 0 || i >= heights.length) continue;
      heights[i] += (volume * (reach + 1 - Math.abs(k))) / weightSum;
    }
    surface.dirty = true;
    return true;
  }

  function spawnPuffs(x, y, amount) {
    const count = Math.min(8, Math.ceil(amount / 1.2));
    for (let n = 0; n < count && puffs.length < MAX_PUFFS; n++) {
      const life = random(0.6, 1.4);
      puffs.push({
        x: x + random(-BRUSH_RADIUS * 0.6, BRUSH_RADIUS * 0.6),
        y: y + random(-4, 3),
        vx: pointer.vx * random(0.15, 0.4) + random(-50, 50),
        vy: Math.min(0, pointer.vy * 0.15) - random(40, 140),
        size: random(1.5, 4.5),
        life,
        maxLife: life,
      });
    }
  }

  function brushAt(x, y, speed) {
    const strength = 1.2 + Math.min(speed / 500, 2.5);
    for (const surface of visibleSurfaces) {
      const rect = surface.rect;
      if (x < rect.left - BRUSH_RADIUS || x > rect.right + BRUSH_RADIUS) continue;
      if (y < rect.top - PILE_MAX - 18 || y > rect.top + 16) continue;
      const heights = surface.heights;
      let removed = 0;
      let topSum = 0;
      let touched = 0;
      for (let i = 0; i < heights.length; i++) {
        const columnX = surface.left + i * surface.step;
        const distance = Math.abs(columnX - x);
        if (distance > BRUSH_RADIUS || heights[i] <= 0) continue;
        if (y < rect.top - heights[i] - 14) continue;
        const take = Math.min(heights[i], strength * (1 - distance / BRUSH_RADIUS) ** 0.7);
        heights[i] -= take;
        removed += take;
        topSum += rect.top - heights[i];
        touched++;
      }
      if (removed > 0.2) {
        surface.dirty = true;
        spawnPuffs(x, topSum / touched, removed);
      }
    }
  }

  function onPointerMove(event) {
    // Nur die Maus wischt Schnee weg und schiebt Flocken. Mit dem Finger blitzte es auf dem
    // Handy (z. B. S21 Ultra mit Brave) beim Wischen über die Haufen schwarz auf.
    if (event.pointerType !== "mouse") return;
    const now = performance.now();
    const x = event.clientX;
    const y = event.clientY;
    const brushing = !held;
    if (pointer.active && now - pointer.time < 200) {
      const elapsed = Math.max(8, now - pointer.time) / 1000;
      pointer.vx = pointer.vx * 0.5 + ((x - pointer.x) / elapsed) * 0.5;
      pointer.vy = pointer.vy * 0.5 + ((y - pointer.y) / elapsed) * 0.5;
      const distance = Math.hypot(x - pointer.x, y - pointer.y);
      const speed = Math.hypot(pointer.vx, pointer.vy);
      const steps = Math.max(1, Math.ceil(distance / 6));
      for (let s = 1; brushing && s <= steps; s++) {
        brushAt(pointer.x + ((x - pointer.x) * s) / steps, pointer.y + ((y - pointer.y) * s) / steps, speed);
      }
    } else {
      pointer.vx = 0;
      pointer.vy = 0;
      if (brushing) brushAt(x, y, 0);
    }
    pointer.x = x;
    pointer.y = y;
    pointer.time = now;
    pointer.active = true;

    if (held) {
      if (event.pointerId === held.pointerId) moveHeld(x, y);
    } else if (event.pointerType !== "touch") {
      const target = findTarget(x, y);
      setCursor(target ? (target.kind === "snowman" ? "pointer" : "grab") : "");
    }
  }

  /* ---------- Schneebälle rollen und Schneemänner bauen ---------- */

  function setCursor(kind) {
    if (kind === cursorState) return;
    cursorState = kind;
    if (kind) root.dataset.snowCursor = kind;
    else delete root.dataset.snowCursor;
  }

  function groundAt(surface, x) {
    const column = clamp(Math.round((x - surface.left) / surface.step), 0, surface.heights.length - 1);
    return surface.rect.top - surface.heights[column] * surface.alpha;
  }

  function snowNear(surface, x) {
    let most = 0;
    for (let dx = -16; dx <= 16; dx += surface.step) {
      const column = columnAt(surface, x + dx);
      if (column >= 0) most = Math.max(most, surface.heights[column]);
    }
    return most;
  }

  function objectPosition(surface, object) {
    // Schneemänner so weit nach innen schieben, dass die Arme noch auf die Canvas passen.
    const reach = object.type === "snowman" ? object.body * 1.75 : object.r;
    const min = PILE_INSET + Math.max(0, reach - surface.padLeft);
    const max = surface.rect.width - PILE_INSET - Math.max(0, reach - surface.padRight);
    object.offset = min <= max ? clamp(object.offset, min, max) : surface.rect.width / 2;
    const x = surface.rect.left + object.offset;
    return { x, ground: groundAt(surface, x) };
  }

  function countObjects() {
    return surfaces.reduce((sum, surface) => sum + surface.objects.length, fallingBalls.length);
  }

  // Platz über dem Haufen: beim ersten Ball gleich für den größten Schneemann anlegen und nie
  // wieder verkleinern. So wird die Canvas beim Bauen nicht ständig neu angelegt.
  const OBJECT_HEADROOM = Math.ceil(objectHeight({ type: "snowman", body: BALL_MAX, head: BALL_MAX * 0.75 })) + 4;

  function updateHeadroom(surface) {
    if (surface.objects.length) surface.base = Math.max(surface.base, PILE_BASE + OBJECT_HEADROOM);
    surface.needsDraw = true;
  }

  function addObject(surface, object) {
    surface.objects.push(object);
    updateHeadroom(surface);
  }

  function removeObject(surface, object) {
    surface.objects.splice(surface.objects.indexOf(object), 1);
    updateHeadroom(surface);
  }

  function burst(x, y, count, power) {
    for (let n = 0; n < count && puffs.length < MAX_PUFFS; n++) {
      const life = random(0.5, 1.2);
      puffs.push({
        x: x + random(-6, 6),
        y: y + random(-4, 4),
        vx: random(-power, power),
        vy: -random(power * 0.4, power * 1.1),
        size: random(1.5, 4),
        life,
        maxLife: life,
      });
    }
  }

  function usableSurfaces() {
    return visibleSurfaces.filter((surface) => surface.rect.top >= navBottom);
  }

  /** Was liegt unter dem Zeiger: ein Schneemann, ein Schneeball oder ein Schneehaufen? */
  function findTarget(x, y) {
    const candidates = usableSurfaces();
    for (const surface of candidates) {
      for (let n = surface.objects.length - 1; n >= 0; n--) {
        const object = surface.objects[n];
        const position = objectPosition(surface, object);
        if (object.type === "ball") {
          const centerY = position.ground - object.r * 0.85;
          if (Math.hypot(x - position.x, y - centerY) <= object.r + 4) return { kind: "ball", surface, object };
        } else if (
          Math.abs(x - position.x) <= object.body + 4 &&
          y <= position.ground + 4 &&
          y >= position.ground - snowmanHeight(object)
        ) {
          return { kind: "snowman", surface, object };
        }
      }
    }
    for (const surface of candidates) {
      if (x < surface.left - 4 || x > surface.rect.right - PILE_INSET + 4) continue;
      if (y < groundAt(surface, x) - 10 || y > surface.rect.top + 8) continue;
      if (snowNear(surface, x) >= GRAB_MIN_SNOW) return { kind: "pile", surface };
    }
    return null;
  }

  function rollSnow(surface, ball, distance) {
    const heights = surface.heights;
    const reach = ball.r * 0.9;
    const first = Math.max(0, Math.floor((ball.x - reach - surface.left) / surface.step));
    const last = Math.min(heights.length - 1, Math.ceil((ball.x + reach - surface.left) / surface.step));
    let removed = 0;
    for (let i = first; i <= last; i++) {
      const closeness = 1 - ((surface.left + i * surface.step - ball.x) / reach) ** 2;
      if (closeness <= 0) continue;
      const take = Math.min(heights[i], distance * ROLL_PICKUP * closeness);
      heights[i] -= take;
      removed += take;
    }
    if (removed <= 0) return;
    surface.dirty = true;
    const area = removed * surface.step * ROLL_GROWTH;
    ball.r = Math.min(BALL_MAX, Math.sqrt(ball.r * ball.r + area / Math.PI));
    if (Math.random() < 0.3) burst(ball.x, ball.y + ball.r * 0.8, 1, 50);
  }

  function grab(target, x, pointerId) {
    if (target.kind === "snowman") {
      target.object.wobble = performance.now() / 1000;
      const position = objectPosition(target.surface, target.object);
      burst(position.x, position.ground - snowmanHeight(target.object) * 0.7, 6, 110);
      suppressNextClick = true;
      return false;
    }

    if (target.kind === "ball") {
      const { surface, object } = target;
      const position = objectPosition(surface, object);
      removeObject(surface, object);
      held = { x: position.x, y: position.ground - object.r * 0.85, r: object.r, rotation: object.rotation };
    } else {
      if (countObjects() >= MAX_SNOW_OBJECTS) return false;
      held = { x, y: groundAt(target.surface, x) - BALL_START * 0.85, r: BALL_START, rotation: 0 };
      rollSnow(target.surface, held, 12);
    }
    Object.assign(held, { pointerId, mode: "roll", surface: target.surface, target: null });
    suppressNextClick = true;
    setCursor("grabbing");
    return true;
  }

  /** Liegender Schneeball, auf den der gehaltene Ball gesetzt werden kann. */
  function findStackTarget(x, y, radius) {
    for (const surface of usableSurfaces()) {
      for (const object of surface.objects) {
        if (object.type !== "ball") continue;
        const position = objectPosition(surface, object);
        const centerY = position.ground - object.r * 0.85;
        const top = position.ground - object.r * 1.85;
        if (Math.abs(x - position.x) > object.r + 2) continue;
        if (y > centerY + object.r * 0.3 || y < top - radius * 2.4 - 16) continue;
        return { surface, object, x: position.x, top };
      }
    }
    return null;
  }

  function findRollSurface(x, y, radius) {
    let best = null;
    let bestDistance = Infinity;
    for (const surface of usableSurfaces()) {
      if (x < surface.left || x > surface.rect.right - PILE_INSET) continue;
      const ground = groundAt(surface, x);
      if (y < ground - radius * 2 - 14 || y > surface.rect.top + 26) continue;
      const distance = Math.abs(y - ground);
      if (distance < bestDistance) {
        best = surface;
        bestDistance = distance;
      }
    }
    return best;
  }

  function moveHeld(x, y) {
    const stack = findStackTarget(x, y, held.r);
    if (stack) {
      Object.assign(held, { mode: "stack", target: stack, surface: null, x: stack.x, y: stack.top - held.r * 0.8 });
      return;
    }

    const surface = findRollSurface(x, y, held.r);
    if (surface) {
      const rolledX = clamp(x, surface.left, surface.rect.right - PILE_INSET);
      const dx = held.mode === "roll" && held.surface === surface ? rolledX - held.x : 0;
      Object.assign(held, { mode: "roll", target: null, surface, x: rolledX });
      if (dx) {
        rollSnow(surface, held, Math.min(Math.abs(dx), 40));
        held.rotation += dx / held.r;
      }
      held.y = groundAt(surface, rolledX) - held.r * 0.85;
      return;
    }

    held.rotation += ((x - held.x) / held.r) * 0.3;
    Object.assign(held, { mode: "air", target: null, surface: null, x, y });
  }

  function buildSnowman(surface, base, radius) {
    const index = surface.objects.indexOf(base);
    if (index < 0) {
      // Der untere Ball ist inzwischen weg: dann bleibt der neue einfach liegen.
      addObject(surface, { type: "ball", offset: base.offset, r: radius, rotation: 0 });
      return;
    }
    const body = Math.max(base.r, radius);
    const man = {
      type: "snowman",
      offset: base.offset,
      body,
      head: clamp(Math.min(base.r, radius), body * 0.45, body * 0.75),
      rotation: base.rotation,
      born: performance.now() / 1000,
      wobble: -10,
      scarf: SCARF_COLORS[Math.floor(Math.random() * SCARF_COLORS.length)],
      flip: Math.random() < 0.5 ? -1 : 1,
    };
    surface.objects[index] = man;
    updateHeadroom(surface);
    const position = objectPosition(surface, man);
    burst(position.x, position.ground - body * 1.7, 14, 140);
  }

  function release() {
    const ball = held;
    held = null;
    setCursor("");

    if (ball.mode === "stack") {
      buildSnowman(ball.target.surface, ball.target.object, ball.r);
    } else if (ball.r < BALL_START + 1) {
      // Nur kurz geklickt, nicht gerollt: kein Mini-Ball, nur etwas Schneestaub.
      burst(ball.x, ball.y, 6, 60);
    } else if (ball.mode === "roll") {
      addObject(ball.surface, { type: "ball", offset: ball.x - ball.surface.rect.left, r: ball.r, rotation: ball.rotation });
    } else {
      fallingBalls.push({
        x: ball.x,
        y: ball.y,
        vx: clamp(pointer.vx * 0.35, -500, 500),
        vy: clamp(pointer.vy * 0.25, -400, 600),
        r: ball.r,
        rotation: ball.rotation,
      });
    }
  }

  function updateFallingBalls(dt) {
    const candidates = usableSurfaces();
    for (let n = fallingBalls.length - 1; n >= 0; n--) {
      const ball = fallingBalls[n];
      const previousBottom = ball.y + ball.r * 0.85;
      ball.vy += GRAVITY * dt;
      ball.vx *= Math.exp(-0.8 * dt);
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.rotation += (ball.vx * dt) / ball.r;
      const bottom = ball.y + ball.r * 0.85;
      let landed = false;

      for (const surface of candidates) {
        if (landed) break;
        if (ball.x < surface.left || ball.x > surface.rect.right - PILE_INSET) continue;
        for (const object of surface.objects) {
          const position = objectPosition(surface, object);
          const top = position.ground - (object.type === "ball" ? object.r * 1.85 : snowmanHeight(object) * 0.9);
          const width = object.type === "ball" ? object.r * 0.95 : object.body;
          if (Math.abs(ball.x - position.x) > width || previousBottom > top + 2 || bottom < top) continue;
          if (object.type === "ball") buildSnowman(surface, object, ball.r);
          else {
            object.wobble = performance.now() / 1000;
            burst(ball.x, top, 12, 130);
          }
          landed = true;
          break;
        }
        if (landed) break;
        const ground = groundAt(surface, ball.x);
        if (previousBottom <= ground && bottom >= ground) {
          addObject(surface, { type: "ball", offset: ball.x - surface.rect.left, r: ball.r, rotation: ball.rotation });
          burst(ball.x, ground, 5, 70);
          landed = true;
        }
      }
      if (landed || ball.y > height + 80) fallingBalls.splice(n, 1);
    }
  }

  // Schneebälle gibt es nur mit der Maus. Auf Handy und Tablet blitzte es beim Greifen
  // und Abstellen schwarz auf, daher bleibt es dort beim Schnee zum Wegwischen.
  function onPointerDown(event) {
    suppressNextClick = false;
    if (held || event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary) return;
    const x = event.clientX;
    const y = event.clientY;
    const target = findTarget(x, y);
    if (!target) return;

    event.preventDefault();
    if (grab(target, x, event.pointerId)) {
      try {
        root.setPointerCapture(event.pointerId);
      } catch {
        // Ohne Capture klappt es trotzdem, solange der Zeiger im Fenster bleibt.
      }
    }
  }

  function onPointerEnd(event) {
    if (held && event.pointerId === held.pointerId) release();
  }

  function updateSurfaces(dt) {
    // Erst alle Positionen lesen, danach schreiben. Abwechselnd lesen und schreiben würde den
    // Browser zwingen, das Layout für jede Karte neu zu berechnen.
    navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
    viewportWidth = root.clientWidth;
    const measured = [];
    for (const surface of surfaces) {
      if (!surface.revealed) {
        if (surface.element.closest(".reveal:not(.is-visible)")) continue;
        surface.revealed = true;
      }
      measured.push([surface, surface.element.getBoundingClientRect()]);
    }

    visibleSurfaces = [];
    for (const [surface, rect] of measured) {
      if (rect.width < 60) {
        setPileShown(surface, false);
        continue;
      }
      if (surface.canvas) placePileCanvas(surface, rect);
      if (rect.bottom < 0 || rect.top - PILE_MAX > height) continue;
      const pileWidth = rect.width - PILE_INSET * 2;
      const columns = Math.max(2, Math.ceil(pileWidth / COLUMN_WIDTH) + 1);
      if (!surface.heights) surface.heights = seedPile(columns);
      else if (surface.heights.length !== columns) surface.heights = resample(surface.heights, columns);
      if (!surface.canvas) createPileCanvas(surface, rect);
      setPileShown(surface, true);
      surface.rect = rect;
      surface.left = rect.left + PILE_INSET;
      surface.step = pileWidth / (columns - 1);
      if (surface.alpha < 1) {
        surface.alpha = Math.min(1, surface.alpha + dt * 1.2);
        surface.needsDraw = true;
      }
      if (surface.dirty) {
        surface.needsDraw = true;
        surface.dirty = settlePile(surface.heights, surface.step);
      }
      visibleSurfaces.push(surface);
    }
  }

  function createPileCanvas(surface, rect) {
    surface.canvas = document.createElement("canvas");
    surface.canvas.className = "snow-pile";
    surface.ctx = surface.canvas.getContext("2d");
    pileLayer.append(surface.canvas);
    placePileCanvas(surface, rect);
  }

  function setPileShown(surface, shown) {
    if (!surface.canvas || surface.shown === shown) return;
    surface.shown = shown;
    surface.needsDraw = true;
    surface.canvas.style.display = shown ? "" : "none";
  }

  // Position im Dokument (nicht im Viewport): ändert sich beim Scrollen nicht,
  // daher bewegt der Browser das Canvas ohne Verzögerung mit der Seite.
  function placePileCanvas(surface, rect) {
    // Seitlicher Platz für Schneemann-Arme, aber nie über den Bildschirmrand hinaus.
    const pileLeft = rect.left + PILE_INSET;
    const pileRight = rect.right - PILE_INSET;
    const padLeft = Math.round(clamp(pileLeft, 4, PILE_PAD));
    const padRight = Math.round(clamp(viewportWidth - pileRight, 4, PILE_PAD));
    const cssWidth = Math.round(pileRight - pileLeft) + padLeft + padRight;
    const cssHeight = surface.base + 4;
    if (cssWidth !== surface.cssWidth || cssHeight !== surface.cssHeight || padLeft !== surface.padLeft) {
      surface.cssWidth = cssWidth;
      surface.cssHeight = cssHeight;
      surface.padLeft = padLeft;
      surface.padRight = padRight;
      surface.canvas.width = Math.round(cssWidth * dpr);
      surface.canvas.height = Math.round(cssHeight * dpr);
      surface.canvas.style.width = `${cssWidth}px`;
      surface.canvas.style.height = `${cssHeight}px`;
      surface.needsDraw = true;
    }
    const docX = Math.round((pileLeft + scrollX - padLeft) * 2) / 2;
    const docY = Math.round((rect.top + scrollY - surface.base) * 2) / 2;
    if (docX !== surface.docX || docY !== surface.docY) {
      surface.docX = docX;
      surface.docY = docY;
      surface.canvas.style.transform = `translate3d(${docX}px, ${docY}px, 0)`;
    }
  }

  function updateFlakes(dt, time) {
    const wind = Math.sin(time * 0.13) * 14 + Math.sin(time * 0.047 + 1.3) * 9;
    const pointerFresh = pointer.active && performance.now() - pointer.time < 1500;
    const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);
    const damping = Math.exp(-2.5 * dt);

    for (let n = 0; n < flakes.length; n++) {
      const flake = flakes[n];
      flake.previousY = flake.y;

      if (pointerFresh && flake.layer > 0) {
        const dx = flake.x - pointer.x;
        const dy = flake.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < CURSOR_PUSH_RADIUS && distance > 0.1) {
          const closeness = 1 - distance / CURSOR_PUSH_RADIUS;
          const push = closeness * (260 + Math.min(pointerSpeed, 1500) * 1.2) * dt;
          flake.vx += (dx / distance) * push + pointer.vx * closeness * 1.5 * dt;
          flake.vy += (dy / distance) * push * 0.6 + pointer.vy * closeness * 0.8 * dt;
        }
      }
      flake.vx *= damping;
      flake.vy *= damping;

      const depth = 0.4 + flake.layer * 0.3;
      flake.x += (wind * depth + Math.sin(time * flake.swaySpeed + flake.phase) * flake.sway + flake.vx) * dt;
      flake.y += (flake.speed + flake.vy) * dt;
      flake.rotation += flake.spin * dt;
      flake.flip += flake.flipSpeed * dt;

      if (flake.lands) {
        for (const surface of visibleSurfaces) {
          const rect = surface.rect;
          if (rect.top < navBottom || flake.x < surface.left || flake.x > rect.right - PILE_INSET) continue;
          const column = columnAt(surface, flake.x);
          if (column < 0) continue;
          const surfaceY = rect.top - surface.heights[column] * surface.alpha;
          if (flake.previousY < surfaceY && flake.y >= surfaceY) {
            if (landFlake(surface, flake)) {
              flakes[n] = createFlake(false);
              break;
            }
          }
        }
      }

      if (flake.y > height + 30 || flake.x < -60 || flake.x > width + 60) flakes[n] = createFlake(false);
    }
  }

  function updatePuffs(dt) {
    for (let n = puffs.length - 1; n >= 0; n--) {
      const puff = puffs[n];
      puff.life -= dt;
      if (puff.life <= 0) {
        puffs.splice(n, 1);
        continue;
      }
      puff.vy += 260 * dt;
      puff.vx *= Math.exp(-1.8 * dt);
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
    }
  }

  function drawFlake(flake) {
    const scaleX = 0.35 + 0.65 * Math.abs(Math.cos(flake.flip));
    const cos = Math.cos(flake.rotation) * dpr;
    const sin = Math.sin(flake.rotation) * dpr;
    ctx.globalAlpha = flake.alpha;
    ctx.setTransform(cos * scaleX, sin * scaleX, -sin, cos, flake.x * dpr, flake.y * dpr);
    const half = flake.size / 2;
    ctx.drawImage(flake.sprite, -half, -half, flake.size, flake.size);
  }

  function sparkleAt(surface, i, time) {
    if (surface.heights[i] < 2.5) return { sparkle: 0, hash: 0 };
    const hash = ((i * 9301 + surface.index * 49297) % 233280) / 233280;
    return { sparkle: Math.max(0, Math.sin(time * (1.2 + hash * 2) + hash * 60)) ** 12, hash };
  }

  function isAnimating(object, time) {
    return object.type === "snowman" && (time - object.born < 1.2 || time - object.wobble < 2.5);
  }

  // Nur neu zeichnen, wenn sich wirklich etwas geändert hat. Jede neu gezeichnete Canvas
  // muss die Grafikkarte neu hochladen. Das Glitzern liegt deshalb auf der Schnee-Ebene,
  // die ohnehin jedes Bild neu gezeichnet wird.
  function drawPileIfNeeded(surface, time) {
    placePileCanvas(surface, surface.rect);
    const animating = surface.objects.some((object) => isAnimating(object, time));
    if (surface.needsDraw || animating) drawPile(surface, time);
    surface.needsDraw = false;
  }

  function drawSparkles(time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#ffffff";
    for (const surface of visibleSurfaces) {
      const { heights, step, rect } = surface;
      for (let i = 3; i < heights.length - 3; i += 5) {
        const { sparkle, hash } = sparkleAt(surface, i, time);
        if (sparkle < 0.05) continue;
        ctx.globalAlpha = surface.alpha * sparkle;
        const x = surface.left + i * step;
        const y = rect.top - heights[i] + 1.5 + hash * heights[i] * 0.5;
        ctx.fillRect(x - 0.6, y - 2, 1.2, 4);
        ctx.fillRect(x - 2, y - 0.6, 4, 1.2);
      }
    }
  }

  function drawPile(surface, time) {
    const { heights, step } = surface;
    const ctx = surface.ctx;
    const left = surface.padLeft;
    const top = surface.base;
    const right = left + step * (heights.length - 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, surface.canvas.width, surface.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = surface.alpha;

    const gradient = ctx.createLinearGradient(0, top - PILE_MAX, 0, top + 2);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.65, "#eef5fc");
    gradient.addColorStop(1, "#b9cde3");
    ctx.beginPath();
    ctx.moveTo(left - 2, top + 1.5);
    for (let i = 0; i < heights.length; i++) ctx.lineTo(left + i * step, top - heights[i]);
    ctx.lineTo(right + 2, top + 1.5);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < heights.length; i++) ctx[i ? "lineTo" : "moveTo"](left + i * step, top - heights[i] + 0.4);
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1;
    ctx.stroke();

    if (!surface.objects.length) return;
    // Ab hier in Viewport-Koordinaten zeichnen, verschoben auf die Lage der Canvas.
    const originX = surface.docX - scrollX;
    const originY = surface.docY - scrollY;
    ctx.setTransform(dpr, 0, 0, dpr, -originX * dpr, -originY * dpr);
    ctx.globalAlpha = surface.alpha;
    for (const object of surface.objects) {
      const position = objectPosition(surface, object);
      if (object.type === "snowman") {
        drawSnowman(ctx, position.x, position.ground, object, time);
      } else {
        drawShadow(ctx, position.x, position.ground, object.r);
        drawBall(ctx, position.x, position.ground - object.r * 0.85, object.r, object.rotation);
      }
    }
  }

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const time = now / 1000;

    updateSurfaces(dt);
    updateFlakes(dt, time);
    updateFallingBalls(dt);
    updatePuffs(dt);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const surface of visibleSurfaces) drawPileIfNeeded(surface, time);
    drawSparkles(time);
    for (const flake of flakes) if (flake.layer === 0) drawFlake(flake);
    for (const flake of flakes) if (flake.layer === 1) drawFlake(flake);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const puff of puffs) {
      ctx.globalAlpha = Math.min(1, (puff.life / puff.maxLife) * 1.4) * 0.9;
      ctx.drawImage(softSprite, puff.x - puff.size, puff.y - puff.size, puff.size * 2, puff.size * 2);
    }

    ctx.globalAlpha = 1;
    for (const ball of fallingBalls) drawBall(ctx, ball.x, ball.y, ball.r, ball.rotation);
    if (held) {
      if (held.mode === "air") {
        ctx.globalAlpha = 0.25;
        drawShadow(ctx, held.x, held.y + held.r + 10, held.r * 0.8);
        ctx.globalAlpha = 1;
      }
      drawBall(ctx, held.x, held.y, held.r, held.rotation);
    }

    for (const flake of flakes) if (flake.layer === 2) drawFlake(flake);
    requestAnimationFrame(frame);
  }

  resize();
  addEventListener("resize", resize, { passive: true });
  addEventListener("pointermove", onPointerMove, { passive: true });
  addEventListener("pointerdown", onPointerDown);
  addEventListener("pointerup", onPointerEnd);
  addEventListener("pointercancel", onPointerEnd);
  document.addEventListener("contextmenu", (event) => held && event.preventDefault());
  document.addEventListener("selectstart", (event) => held && event.preventDefault());
  // Nach dem Ziehen keinen Link öffnen, auf dem der Schnee zufällig liegt.
  addEventListener(
    "click",
    (event) => {
      if (!suppressNextClick) return;
      suppressNextClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
  document.addEventListener("pointerleave", () => (pointer.active = false));
  addEventListener("blur", () => {
    pointer.active = false;
    if (held) release();
  });
  requestAnimationFrame(frame);
}
