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
const PILE_PAD = 4;
const PILE_BASE = PILE_MAX + 6;
const PILE_CANVAS_HEIGHT = PILE_BASE + 4;
const BRUSH_RADIUS = 24;
const CURSOR_PUSH_RADIUS = 90;
const SPRITE_SIZE = 96;
const MAX_PUFFS = 500;
const BULB_COLORS = ["#ff4d5e", "#ffc94a", "#4ddf8b", "#58a6ff", "#ff7ad9"];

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

function pointOnCurve(t, x0, cx, x1, top, control) {
  const u = 1 - t;
  return {
    x: u * u * x0 + 2 * u * t * cx + t * t * x1,
    y: u * u * top + 2 * u * t * control + t * t * top,
    dx: 2 * u * (cx - x0) + 2 * t * (x1 - cx),
    dy: 2 * u * (control - top) + 2 * t * (top - control),
  };
}

function buildLightString(width) {
  const height = 52;
  const top = 1;
  const sag = 15;
  const spans = Math.max(3, Math.round(width / 160));
  const spanWidth = width / spans;
  let wire = "";
  let hooks = "";
  let bulbs = "";
  let index = 0;

  for (let span = 0; span < spans; span++) {
    const x0 = span * spanWidth;
    const x1 = x0 + spanWidth;
    const cx = x0 + spanWidth / 2;
    const control = top + sag * 2;
    wire += `M${x0.toFixed(1)} ${top} Q${cx.toFixed(1)} ${control} ${x1.toFixed(1)} ${top}`;
    if (span > 0) hooks += `<circle cx="${x0.toFixed(1)}" cy="${top + 1}" r="2.2"/>`;

    for (const t of [0.17, 0.39, 0.61, 0.83]) {
      const point = pointOnCurve(t, x0, cx, x1, top, control);
      const angle = ((Math.atan2(point.dy, point.dx) * 180) / Math.PI) * 0.55;
      const colorIndex = index % BULB_COLORS.length;
      const duration = random(1.6, 3.4).toFixed(2);
      const delay = (-(index % 7) * 0.45 - random(0, 1.2)).toFixed(2);
      bulbs += `<g class="bulb" style="--duration:${duration}s;--delay:${delay}s" transform="translate(${point.x.toFixed(1)} ${point.y.toFixed(1)}) rotate(${angle.toFixed(1)})">
        <circle class="bulb-glow" cy="11" r="15" fill="url(#bulb-glow-${colorIndex})"/>
        <rect x="-2.6" y="-0.5" width="5.2" height="5.5" rx="1.2" fill="#2a3038"/>
        <path class="bulb-glass" d="M-3.6 4.6 C -6 8.5, -5.2 15, 0 18.5 C 5.2 15, 6 8.5, 3.6 4.6 Z" fill="${BULB_COLORS[colorIndex]}"/>
        <ellipse cx="-1.6" cy="9.5" rx="1" ry="2.8" fill="#fff" opacity="0.55"/>
      </g>`;
      index++;
    }
  }

  const gradients = BULB_COLORS.map(
    (color, i) =>
      `<radialGradient id="bulb-glow-${i}"><stop offset="0" stop-color="${color}" stop-opacity="0.65"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
  ).join("");

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>${gradients}</defs>
    <path d="${wire}" fill="none" stroke="#1b1f24" stroke-width="1.8"/>
    <path d="${wire}" fill="none" stroke="#3a4250" stroke-width="0.6" transform="translate(0 -0.6)"/>
    <g fill="#2a3038">${hooks}</g>
    ${bulbs}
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
    docX: NaN,
    docY: NaN,
    shown: false,
  }));
  const flakes = [];
  const puffs = [];
  const pointer = { x: -1e4, y: -1e4, vx: 0, vy: 0, active: false, time: 0 };

  let width = 0;
  let height = 0;
  let dpr = 1;
  let visibleSurfaces = [];
  let navBottom = 0;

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
    // Den Puffer nur neu anlegen, wenn er wirklich zu klein ist – das spart Ruckler beim Scrollen.
    if (width !== canvasWidth || height > canvasHeight || dpr !== canvasDpr) {
      const sameWidth = width === canvasWidth;
      canvasWidth = width;
      canvasHeight = sameWidth ? Math.max(height, canvasHeight) : height;
      canvasDpr = dpr;
      canvas.width = Math.round(canvasWidth * dpr);
      canvas.height = Math.round(canvasHeight * dpr);
      canvas.style.width = `${canvasWidth}px`;
      canvas.style.height = `${canvasHeight}px`;
      for (const surface of surfaces) surface.cssWidth = 0;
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
    const now = performance.now();
    const x = event.clientX;
    const y = event.clientY;
    if (pointer.active && now - pointer.time < 200) {
      const elapsed = Math.max(8, now - pointer.time) / 1000;
      pointer.vx = pointer.vx * 0.5 + ((x - pointer.x) / elapsed) * 0.5;
      pointer.vy = pointer.vy * 0.5 + ((y - pointer.y) / elapsed) * 0.5;
      const distance = Math.hypot(x - pointer.x, y - pointer.y);
      const speed = Math.hypot(pointer.vx, pointer.vy);
      const steps = Math.max(1, Math.ceil(distance / 6));
      for (let s = 1; s <= steps; s++) {
        brushAt(pointer.x + ((x - pointer.x) * s) / steps, pointer.y + ((y - pointer.y) * s) / steps, speed);
      }
    } else {
      pointer.vx = 0;
      pointer.vy = 0;
      brushAt(x, y, 0);
    }
    pointer.x = x;
    pointer.y = y;
    pointer.time = now;
    pointer.active = true;
  }

  function updateSurfaces(dt) {
    navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
    visibleSurfaces = [];
    for (const surface of surfaces) {
      if (!surface.revealed) {
        if (surface.element.closest(".reveal:not(.is-visible)")) continue;
        surface.revealed = true;
      }
      const rect = surface.element.getBoundingClientRect();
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
      surface.alpha = Math.min(1, surface.alpha + dt * 1.2);
      if (surface.dirty) surface.dirty = settlePile(surface.heights, surface.step);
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
    surface.canvas.style.display = shown ? "" : "none";
  }

  // Position im Dokument (nicht im Viewport): ändert sich beim Scrollen nicht,
  // daher bewegt der Browser das Canvas ohne Verzögerung mit der Seite.
  function placePileCanvas(surface, rect) {
    const cssWidth = Math.round(rect.width - PILE_INSET * 2 + PILE_PAD * 2);
    if (cssWidth !== surface.cssWidth) {
      surface.cssWidth = cssWidth;
      surface.canvas.width = Math.round(cssWidth * dpr);
      surface.canvas.height = Math.round(PILE_CANVAS_HEIGHT * dpr);
      surface.canvas.style.width = `${cssWidth}px`;
      surface.canvas.style.height = `${PILE_CANVAS_HEIGHT}px`;
    }
    const docX = Math.round((rect.left + scrollX + PILE_INSET - PILE_PAD) * 2) / 2;
    const docY = Math.round((rect.top + scrollY - PILE_BASE) * 2) / 2;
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

  function drawPile(surface, time) {
    const { heights, step } = surface;
    const ctx = surface.ctx;
    const left = PILE_PAD;
    const top = PILE_BASE;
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

    ctx.fillStyle = "#ffffff";
    for (let i = 3; i < heights.length - 3; i += 5) {
      if (heights[i] < 2.5) continue;
      const hash = ((i * 9301 + surface.index * 49297) % 233280) / 233280;
      const sparkle = Math.max(0, Math.sin(time * (1.2 + hash * 2) + hash * 60)) ** 12;
      if (sparkle < 0.05) continue;
      ctx.globalAlpha = surface.alpha * sparkle;
      const x = left + i * step;
      const y = top - heights[i] + 1.5 + hash * heights[i] * 0.5;
      ctx.fillRect(x - 0.6, y - 2, 1.2, 4);
      ctx.fillRect(x - 2, y - 0.6, 4, 1.2);
    }
  }

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const time = now / 1000;

    updateSurfaces(dt);
    updateFlakes(dt, time);
    updatePuffs(dt);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const surface of visibleSurfaces) drawPile(surface, time);
    for (const flake of flakes) if (flake.layer === 0) drawFlake(flake);
    for (const flake of flakes) if (flake.layer === 1) drawFlake(flake);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const puff of puffs) {
      ctx.globalAlpha = Math.min(1, (puff.life / puff.maxLife) * 1.4) * 0.9;
      ctx.drawImage(softSprite, puff.x - puff.size, puff.y - puff.size, puff.size * 2, puff.size * 2);
    }

    for (const flake of flakes) if (flake.layer === 2) drawFlake(flake);
    requestAnimationFrame(frame);
  }

  resize();
  addEventListener("resize", resize, { passive: true });
  addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerleave", () => (pointer.active = false));
  addEventListener("blur", () => (pointer.active = false));
  requestAnimationFrame(frame);
}
