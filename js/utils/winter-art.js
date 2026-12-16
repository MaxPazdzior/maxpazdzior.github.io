import { prefersReducedMotion } from "./dom.js";

// Zeichenwerkzeug für die Winter- und Weihnachtsdeko: Zweige, Tannen, Kugeln, Häuser und Flammen.
// Alles entsteht im Canvas, ohne Bilddateien. Formen mit festem Startwert sehen bei jedem Laden gleich aus.

export const MAX_DPR = 2;

/** Zufallszahlen mit festem Startwert. */
export function seededRandom(seed) {
  let state = seed;
  return (min = 0, max = 1) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}

/** Canvas in CSS-Pixeln, intern scharf für hochauflösende Bildschirme. */
export function createLayer(width, height, canvas = document.createElement("canvas")) {
  const dpr = Math.min(devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.lineCap = "round";
  g.lineJoin = "round";
  return { canvas, g, width, height };
}

/** Zeichnet nur, solange das Element sichtbar ist. Bei „Bewegung reduzieren“ gibt es ein einziges Standbild. */
export function animateWhileVisible(element, draw, fps = 30) {
  if (prefersReducedMotion) {
    draw(0, 0);
    return;
  }
  let frameId = 0;
  let last = 0;
  const loop = (now) => {
    frameId = requestAnimationFrame(loop);
    const elapsed = (now - last) / 1000;
    if (elapsed < 1 / fps - 0.004) return;
    last = now;
    draw(now / 1000, Math.min(elapsed, 0.1));
  };
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frameId);
    if (entry.isIntersecting) frameId = requestAnimationFrame(loop);
  }).observe(element);
}

export function polygon(g, points, fill) {
  g.beginPath();
  points.forEach(([x, y], index) => g[index ? "lineTo" : "moveTo"](x, y));
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
}

export function gradient(g, [x0, y0, x1, y1], stops) {
  const result = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([offset, color]) => result.addColorStop(offset, color));
  return result;
}

/** Weicher Lichtschein, color als "r, g, b". */
export function drawGlow(g, x, y, radius, color, alpha) {
  const glow = g.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgba(${color}, ${alpha})`);
  glow.addColorStop(0.35, `rgba(${color}, ${alpha * 0.35})`);
  glow.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = glow;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Runder, weicher Fleck zum schnellen Stempeln (Rauch, Lichter). */
export function createSoftSprite(color, size = 64) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  drawGlow(g, size / 2, size / 2, size / 2, color, 1);
  return canvas;
}

/* ---------- Tannengrün ---------- */

function needleColor(rand, shade) {
  return `hsl(${rand(140, 162).toFixed(0)} ${rand(26, 42).toFixed(0)}% ${(6 + shade * 26 + rand(-2, 4)).toFixed(1)}%)`;
}

/** Ein Zweig mit einzelnen Nadeln. shade: 0 = im Schatten, 1 = im Licht. */
export function drawTwig(g, rand, { x, y, angle, length, needle, shade, snow = false }) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const step = Math.max(0.9, needle * 0.17);

  g.strokeStyle = "#2c211a";
  g.lineWidth = Math.max(0.5, needle * 0.12);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + dx * length, y + dy * length);
  g.stroke();

  // Drei Durchgänge, von dunkel nach hell, ergeben Tiefe im Zweig.
  g.lineWidth = Math.max(0.45, needle * 0.1);
  for (let pass = 0; pass < 3; pass++) {
    g.strokeStyle = needleColor(rand, Math.min(1, shade * (0.55 + pass * 0.35)));
    g.beginPath();
    for (let d = pass * step * 0.4; d <= length; d += step * 1.4) {
      const size = needle * rand(0.75, 1.1) * (1 - 0.4 * (d / length));
      for (const side of [-1, 1]) {
        const a = angle + side * rand(0.45, 1.05);
        const px = x + dx * d;
        const py = y + dy * d;
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a) * size, py + Math.sin(a) * size);
      }
    }
    g.stroke();
  }

  if (!snow) return;
  // Schnee liegt in kleinen Klumpen auf der Oberseite.
  const count = Math.max(2, Math.round(length / (needle * 0.4)));
  for (const [offset, color] of [
    [-0.16, "rgba(132, 158, 192, 0.75)"],
    [-0.34, "rgba(224, 234, 246, 0.92)"],
  ]) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < count; i++) {
      const d = length * (0.25 + (0.78 * i) / count);
      const size = needle * rand(0.16, 0.36);
      const cx = x + dx * d + rand(-0.8, 0.8);
      const cy = y + dy * d + needle * offset;
      g.moveTo(cx + size * 1.5, cy);
      g.ellipse(cx, cy, size * 1.5, size * 0.85, angle * 0.4, 0, Math.PI * 2);
    }
    g.fill();
  }
}

/**
 * Nadelbaum aus vielen Zweigen, unten breit und nach oben in Etagen schmaler.
 * Gibt die vorderen Zweigspitzen zurück, dort hängen Lichter und Kugeln.
 */
export function drawConifer(g, rand, { x, y, height, spread = 0.29, snow = 0.55, shade = 0.45 }) {
  const trunk = height * 0.05;
  g.fillStyle = gradient(g, [x - trunk / 2, 0, x + trunk / 2, 0], [[0, "#3a2b20"], [0.4, "#54402f"], [1, "#1a130e"]]);
  g.fillRect(x - trunk / 2, y - height * 0.14, trunk, height * 0.14);

  const crown = height * 0.94;
  const top = y - height;
  const tips = [];
  for (let d = crown; d > 1; d -= Math.max(1.5, height * 0.021)) {
    const t = d / crown;
    const tier = 0.78 + 0.22 * ((t * 7.5) % 1);
    const radius = height * spread * t ** 0.86 * tier;
    const branches = Array.from({ length: Math.round(4 + t * 8) }, () => rand(-1, 1) * 1.5);
    // Seitliche Zweige zuerst, die zum Betrachter zeigenden liegen obenauf.
    branches.sort((a, b) => Math.cos(a) - Math.cos(b));
    for (const phi of branches) {
      const reach = radius * rand(0.8, 1.1);
      const side = Math.sin(phi);
      const front = Math.cos(phi);
      const startX = x + side * reach * 0.2;
      const startY = top + d - reach * 0.12;
      const endX = x + side * reach;
      const endY = top + d + reach * 0.16 + front * radius * 0.24;
      drawTwig(g, rand, {
        x: startX,
        y: startY,
        angle: Math.atan2(endY - startY, endX - startX),
        length: Math.hypot(endX - startX, endY - startY),
        needle: Math.max(1.7, height * 0.034),
        shade: shade * (0.5 + 0.5 * front) * (1 - side * 0.28),
        snow: rand() < snow,
      });
      if (front > 0.25) tips.push({ x: endX, y: endY, front });
    }
  }
  return tips;
}

/* ---------- Christbaumkugel ---------- */

export const BAUBLE_TONES = [
  { light: "255, 150, 140", base: "#c01824", dark: "#5c0710", deep: "#2b0307" },
  { light: "255, 232, 170", base: "#d49a32", dark: "#7a4a0c", deep: "#352003" },
  { light: "255, 255, 255", base: "#aeb9c6", dark: "#556172", deep: "#222a35" },
  { light: "150, 190, 255", base: "#1f4fae", dark: "#0b2257", deep: "#040e28" },
  { light: "150, 235, 190", base: "#14734a", dark: "#07391f", deep: "#02180d" },
];

export function drawBauble(g, x, y, r, tone) {
  // Metallkappe mit Öse
  g.strokeStyle = "#c9a254";
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.beginPath();
  g.arc(x, y - r * 1.34, r * 0.13, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = gradient(g, [x - r * 0.26, 0, x + r * 0.26, 0], [[0, "#7c5a1e"], [0.35, "#f6e0a0"], [0.6, "#c2943f"], [1, "#573c10"]]);
  g.fillRect(x - r * 0.24, y - r * 1.22, r * 0.48, r * 0.3);

  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.clip();
  const body = g.createRadialGradient(x - r * 0.34, y - r * 0.4, r * 0.04, x, y, r * 1.02);
  body.addColorStop(0, `rgb(${tone.light})`);
  body.addColorStop(0.28, tone.base);
  body.addColorStop(0.74, tone.dark);
  body.addColorStop(1, tone.deep);
  g.fillStyle = body;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  // Gegenlicht am unteren Rand
  drawGlow(g, x + r * 0.34, y + r * 0.72, r * 0.8, tone.light, 0.42);
  // Gespiegeltes Fenster, an die Wölbung angepasst
  g.translate(x - r * 0.38, y - r * 0.42);
  g.rotate(-0.62);
  g.scale(1, 0.58);
  drawGlow(g, 0, 0, r * 0.46, "255, 255, 255", 0.95);
  g.restore();

  g.strokeStyle = `rgba(${tone.light}, 0.3)`;
  g.lineWidth = r * 0.05;
  g.beginPath();
  g.arc(x, y, r * 0.93, 0.15, 1.5);
  g.stroke();
}

/* ---------- Haus ---------- */

const SNOW_LIGHT = "#e3ecf7";
const SNOW_SHADE = "#8fa6c4";

function drawWindow(g, x, y, width, height) {
  g.fillStyle = "#1d1511";
  g.fillRect(x - 1, y - 1, width + 2, height + 2);
  g.fillStyle = gradient(g, [0, y, 0, y + height], [[0, "#ffb755"], [0.45, "#ffe3a1"], [1, "#f59a35"]]);
  g.fillRect(x, y, width, height);
  // Vorhänge und Sprossen
  g.fillStyle = "rgba(150, 70, 20, 0.35)";
  g.fillRect(x, y, width * 0.18, height);
  g.fillRect(x + width * 0.82, y, width * 0.18, height);
  g.fillStyle = "#2a1d14";
  g.fillRect(x + width / 2 - 0.4, y, 0.8, height);
  g.fillRect(x, y + height * 0.42, width, 0.8);
  g.fillStyle = SNOW_LIGHT;
  g.fillRect(x - 1.4, y + height + 0.4, width + 2.8, Math.max(0.9, height * 0.12));
}

/** Verschneites Haus, schräg von vorn. Gibt Fenster (für den Lichtschein) und Schornstein zurück. */
export function drawHouse(g, rand, { x, y, width, wall = "#54402f", church = false }) {
  const front = width * 0.48;
  const side = width * 0.5;
  const wallHeight = width * 0.34;
  const roofHeight = width * 0.36;
  const lift = side * 0.1;
  const apex = [x + front / 2, y - wallHeight - roofHeight];
  const backApex = [apex[0] + side, apex[1] - lift + width * 0.02];
  const over = width * 0.05;
  const right = x + front + side;

  // Schornstein hinter dem First
  const chimney = { x: apex[0] + side * 0.62, y: apex[1] - width * 0.13 };
  if (!church) {
    g.fillStyle = gradient(g, [chimney.x - width * 0.05, 0, chimney.x + width * 0.05, 0], [[0, "#6b4334"], [1, "#2c1a14"]]);
    g.fillRect(chimney.x - width * 0.045, chimney.y, width * 0.09, width * 0.24);
    g.fillStyle = SNOW_LIGHT;
    g.beginPath();
    g.ellipse(chimney.x, chimney.y, width * 0.06, width * 0.026, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Seitenwand (im Schatten) und Giebelwand
  polygon(g, [[x + front, y], [right, y - lift], [right, y - lift - wallHeight * 0.95], [x + front, y - wallHeight]], wall);
  polygon(g, [[x + front, y], [right, y - lift], [right, y - lift - wallHeight * 0.95], [x + front, y - wallHeight]], "rgba(8, 14, 26, 0.5)");
  polygon(g, [[x, y], [x + front, y], [x + front, y - wallHeight], apex, [x, y - wallHeight]], wall);
  g.fillStyle = gradient(g, [0, apex[1], 0, y], [[0, "rgba(6, 10, 20, 0.55)"], [0.6, "rgba(6, 10, 20, 0.1)"], [1, "rgba(6, 10, 20, 0.4)"]]);
  g.fill();

  // Holzbretter
  g.strokeStyle = "rgba(0, 0, 0, 0.22)";
  g.lineWidth = 0.5;
  g.beginPath();
  for (let line = y - width * 0.04; line > y - wallHeight; line -= width * 0.04) {
    g.moveTo(x, line);
    g.lineTo(x + front, line);
    g.lineTo(right, line - lift);
  }
  g.stroke();

  // Fenster und Tür
  const windows = [];
  const addWindow = (wx, wy, w, h) => {
    drawWindow(g, wx, wy, w, h);
    windows.push({ x: wx + w / 2, y: wy + h / 2, size: h });
  };
  const size = width * 0.11;
  addWindow(x + front * 0.14, y - wallHeight * 0.78, size, size * 1.15);
  addWindow(x + front / 2 - size * 0.4, y - wallHeight * 1.28, size * 0.8, size * 0.95);
  addWindow(x + front + side * 0.16, y - wallHeight * 0.8 - lift * 0.2, size, size * 1.1);
  addWindow(x + front + side * 0.6, y - wallHeight * 0.8 - lift * 0.65, size, size * 1.1);
  g.fillStyle = gradient(g, [0, y - wallHeight * 0.66, 0, y], [[0, "#6b2a1c"], [1, "#3a140d"]]);
  g.fillRect(x + front * 0.6, y - wallHeight * 0.66, front * 0.24, wallHeight * 0.66);

  // Schneedach: Fläche, dicke Kante und Schatten darunter
  const eave = [x + front + over, y - wallHeight + over * 0.9];
  const backEave = [right + over, y - lift - wallHeight * 0.95 + over * 0.7];
  polygon(
    g,
    [apex, backApex, backEave, eave],
    gradient(g, [apex[0], apex[1], apex[0] + side * 0.3, eave[1]], [[0, SNOW_LIGHT], [0.55, "#bccde2"], [1, SNOW_SHADE]]),
  );
  g.strokeStyle = "rgba(10, 16, 28, 0.55)";
  g.lineWidth = width * 0.03;
  g.beginPath();
  g.moveTo(x - over * 0.6, y - wallHeight + over * 1.5);
  g.lineTo(apex[0], apex[1] + width * 0.05);
  g.lineTo(eave[0] - over * 0.2, eave[1] + width * 0.03);
  g.lineTo(backEave[0], backEave[1] + width * 0.03);
  g.stroke();
  g.strokeStyle = SNOW_LIGHT;
  g.lineWidth = width * 0.055;
  g.beginPath();
  g.moveTo(x - over, y - wallHeight + over * 0.9);
  g.quadraticCurveTo(x + front * 0.2, y - wallHeight - roofHeight * 0.36, ...apex);
  g.quadraticCurveTo(x + front * 0.78, y - wallHeight - roofHeight * 0.42, ...eave);
  g.stroke();
  g.strokeStyle = "#c9d8ea";
  g.lineWidth = width * 0.045;
  g.beginPath();
  g.moveTo(...eave);
  for (let i = 1; i <= 5; i++) {
    const t = i / 5;
    g.lineTo(eave[0] + (backEave[0] - eave[0]) * t, eave[1] + (backEave[1] - eave[1]) * t + rand(-0.6, 0.8));
  }
  g.stroke();

  // Eiszapfen an der Traufe
  g.strokeStyle = "rgba(214, 230, 248, 0.7)";
  g.lineWidth = Math.max(0.5, width * 0.01);
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const t = rand(0.02, 0.98);
    const ix = eave[0] + (backEave[0] - eave[0]) * t;
    const iy = eave[1] + (backEave[1] - eave[1]) * t + width * 0.02;
    g.moveTo(ix, iy);
    g.lineTo(ix, iy + rand(width * 0.02, width * 0.06));
  }
  g.stroke();

  if (church) drawTower(g, x + front * 0.2, y, width, wall, windows);
  return { windows, chimney: church ? null : chimney };
}

function drawTower(g, x, y, width, wall, windows) {
  const w = width * 0.26;
  const h = width * 0.95;
  const tip = y - h - width * 0.62;
  g.fillStyle = wall;
  g.fillRect(x, y - h, w, h);
  g.fillStyle = gradient(g, [x, 0, x + w, 0], [[0, "rgba(255, 255, 255, 0.08)"], [0.5, "rgba(0, 0, 0, 0.1)"], [1, "rgba(0, 0, 0, 0.5)"]]);
  g.fillRect(x, y - h, w, h);
  drawWindow(g, x + w * 0.34, y - h * 0.5, w * 0.32, w * 0.6);
  windows.push({ x: x + w / 2, y: y - h * 0.44, size: w * 0.5 });
  // Turmuhr
  g.fillStyle = "#ffe2a6";
  g.beginPath();
  g.arc(x + w / 2, y - h * 0.82, w * 0.2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#3a2716";
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(x + w / 2, y - h * 0.82 - w * 0.14);
  g.lineTo(x + w / 2, y - h * 0.82);
  g.lineTo(x + w / 2 + w * 0.1, y - h * 0.82);
  g.stroke();
  polygon(
    g,
    [[x - w * 0.14, y - h + 1], [x + w / 2, tip], [x + w * 1.14, y - h + 1]],
    gradient(g, [x, 0, x + w, 0], [[0, SNOW_LIGHT], [0.5, "#b9cbe1"], [1, "#5d7597"]]),
  );
  g.strokeStyle = "#c9a254";
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(x + w / 2, tip);
  g.lineTo(x + w / 2, tip - width * 0.09);
  g.moveTo(x + w / 2 - width * 0.025, tip - width * 0.06);
  g.lineTo(x + w / 2 + width * 0.025, tip - width * 0.06);
  g.stroke();
}

/* ---------- Kerzenflamme ---------- */

export function drawFlame(g, x, y, size, time, seed) {
  const flicker = Math.sin(time * 9.1 + seed * 5) * 0.035 + Math.sin(time * 5.7 + seed * 3) * 0.05;
  const sway = (Math.sin(time * 1.7 + seed) * 0.06 + Math.sin(time * 4.3 + seed * 2) * 0.035) * size;
  const height = size * (1 + flicker);
  const width = size * 0.235 * (1 - flicker * 0.6);

  g.save();
  g.globalCompositeOperation = "lighter";
  drawGlow(g, x, y - height * 0.45, size * 2.6, "255, 150, 50", 0.32 + flicker * 0.5);
  drawGlow(g, x, y - height * 0.45, size * 1.1, "255, 196, 110", 0.5);
  g.restore();

  const shape = (w, h) => {
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x - w * 1.25, y - h * 0.12, x - w * 0.95, y - h * 0.52, x + sway, y - h);
    g.bezierCurveTo(x + w * 0.95, y - h * 0.52, x + w * 1.25, y - h * 0.12, x, y);
  };
  g.save();
  g.shadowColor = "rgba(255, 160, 60, 0.9)";
  g.shadowBlur = size * 0.3;
  shape(width, height);
  g.fillStyle = gradient(g, [0, y, 0, y - height], [
    [0, "rgba(64, 104, 255, 0.55)"],
    [0.16, "rgba(255, 140, 50, 0.6)"],
    [0.42, "#ffd071"],
    [0.75, "#ffb03f"],
    [1, "rgba(255, 120, 30, 0.55)"],
  ]);
  g.fill();
  g.restore();
  shape(width * 0.58, height * 0.72);
  g.fillStyle = gradient(g, [0, y, 0, y - height * 0.72], [
    [0, "rgba(255, 200, 120, 0)"],
    [0.3, "rgba(255, 246, 214, 0.95)"],
    [1, "rgba(255, 230, 150, 0.5)"],
  ]);
  g.fill();
}
