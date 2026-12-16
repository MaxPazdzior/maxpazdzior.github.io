import { select } from "../utils/dom.js";
import { BAUBLE_TONES, createLayer, drawBauble, drawTwig, seededRandom } from "../utils/winter-art.js";

// Lichterkette unter der Navigation, in der Weihnachtszeit mit Tannengirlande und Christbaumkugeln.
// Die Aufhängepunkte liegen knapp über der Unterkante der Navigation, so verschwindet das Kabel
// dahinter (abgeschnitten über .light-string in css/winter.css).
const LIGHTS_HEIGHT = 56;
const GARLAND_HEIGHT = 72;
const STRAND_TOP = -3;
const BULB_GLASS = "M-1.8 4.4C-2.2 6-3.8 7.2-3.8 10a3.8 3.8 0 0 0 7.6 0C3.8 7.2 2.2 6 1.8 4.4z";
// Farbiges Glas: [heller Kern, Glas, dunkler Rand, Lichtschein]
const BULB_COLORS = [
  ["#ffe3d6", "#ff5a45", "#a81710", "#ff4a36"],
  ["#fff6da", "#ffbf47", "#c06c0c", "#ffab35"],
  ["#e4ffe9", "#3ccb74", "#0c6e3a", "#35d07a"],
  ["#e2efff", "#4b8dff", "#1440a8", "#4a8cff"],
  ["#ffe4f6", "#ee62bd", "#8d1c6b", "#f062c0"],
];

export function addLightString({ garland }) {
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
    const spans = createSpans(width, { seed: 24, spanWidth: 250, sag: 0.075 });
    holder.innerHTML = buildLightString(width, spans);
    if (!garland) return;
    holder.prepend(buildGarland(width, spans));
    holder.append(...buildBaubles(spans));
  };
  render();
  addEventListener("resize", render, { passive: true });
}

/* ---------- Bögen ---------- */

/** Ungleich breite Bögen, breite hängen tiefer durch als schmale. */
function createSpans(width, { seed, spanWidth, sag }) {
  const rand = seededRandom(seed);
  const weights = Array.from({ length: Math.max(2, Math.round(width / spanWidth)) }, () => rand(0.72, 1.28));
  const unit = width / weights.reduce((sum, weight) => sum + weight, 0);
  let x = 0;
  return weights.map((weight) => {
    const span = { x, length: weight * unit, depth: weight * unit * sag * rand(0.85, 1.15) };
    x += span.length;
    return span;
  });
}

function pointOnSpan({ x, length, depth }, t) {
  return { x: x + length * t, y: STRAND_TOP + 4 * depth * t * (1 - t), slope: (4 * depth * (1 - 2 * t)) / length };
}

/* ---------- Lichter ---------- */

function buildStrand(spans, { seed, spacing, bulb }) {
  const rand = seededRandom(seed);
  let color = 0;
  let wire = `M0 ${STRAND_TOP}`;
  let bulbs = "";

  for (const span of spans) {
    const { x, length, depth } = span;
    wire += `Q${(x + length / 2).toFixed(1)} ${(STRAND_TOP + depth * 2).toFixed(1)} ${(x + length).toFixed(1)} ${STRAND_TOP}`;
    const count = Math.max(2, Math.round(length / spacing));
    for (let i = 0; i < count; i++) {
      const point = pointOnSpan(span, (i + 0.5 + rand(-0.14, 0.14)) / count);
      const transform = `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)}) rotate(${rand(-7, 7).toFixed(1)})`;
      // Die meisten Birnen leuchten ruhig, nur einzelne flackern sichtbar.
      const low = rand() < 0.2 ? rand(0.35, 0.55) : rand(0.8, 0.92);
      const style = `--low:${low.toFixed(2)};--duration:${rand(3.5, 8).toFixed(2)}s;--delay:${(-rand(0, 8)).toFixed(2)}s`;
      // Zufällige Reihenfolge, aber nie zweimal dieselbe Farbe nebeneinander
      color = (color + 1 + Math.floor(rand(0, BULB_COLORS.length - 1))) % BULB_COLORS.length;
      bulbs += `<g transform="${transform}">${bulb(style, color)}</g>`;
    }
  }
  return { wire, bulbs };
}

function buildLightString(width, spans) {
  const front = buildStrand(spans, {
    seed: 24,
    spacing: 40,
    bulb: (style, color) => `
      <path d="M-1.9 0h3.8l-.3 4.6h-3.2z" fill="#14181c"/>
      <path d="M-1.9 1.6h3.8M-1.8 3.1h3.6" stroke="#4a535d" stroke-width=".5"/>
      <path d="${BULB_GLASS}" fill="${BULB_COLORS[color][2]}"/>
      <g class="bulb-light" style="${style}">
        <circle cy="9.6" r="18" fill="url(#bulb-halo-${color})"/>
        <path d="${BULB_GLASS}" fill="url(#bulb-glass-${color})"/>
      </g>`,
  });
  // Zweiter Strang weiter hinten: kleiner, dunkler und unscharf (siehe .light-string-back)
  const back = buildStrand(createSpans(width, { seed: 7, spanWidth: 330, sag: 0.03 }), {
    seed: 7,
    spacing: 31,
    bulb: (style, color) => `<circle class="bulb-light" style="${style}" cy="2.5" r="1.8" fill="${BULB_COLORS[color][1]}"/>`,
  });
  const gradients = BULB_COLORS.map(
    ([core, glass, edge, glow], index) => `
      <radialGradient id="bulb-halo-${index}">
        <stop offset="0" stop-color="${glow}" stop-opacity=".55"/>
        <stop offset=".35" stop-color="${glow}" stop-opacity=".2"/>
        <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="bulb-glass-${index}" cx=".5" cy=".5" r=".64">
        <stop offset="0" stop-color="${core}"/>
        <stop offset=".5" stop-color="${glass}"/>
        <stop offset="1" stop-color="${edge}"/>
      </radialGradient>`,
  ).join("");

  return `<svg width="${width}" height="${LIGHTS_HEIGHT}" viewBox="0 0 ${width} ${LIGHTS_HEIGHT}">
    <defs>${gradients}</defs>
    <g class="light-string-back">
      <path d="${back.wire}" fill="none" stroke="#0b0e11" stroke-width="1"/>
      ${back.bulbs}
    </g>
    <g class="light-string-wire" fill="none">
      <path d="${front.wire}" stroke="#0b0e11" stroke-width="2"/>
      <path d="${front.wire}" stroke="#2b3239" stroke-width=".9" stroke-dasharray="3 1.4"/>
    </g>
    ${front.bulbs}
  </svg>`;
}

/* ---------- Tannengirlande ---------- */

function buildGarland(width, spans) {
  const { canvas, g } = createLayer(width, GARLAND_HEIGHT);
  canvas.className = "garland";
  const rand = seededRandom(91);

  // Drei Lagen von hinten (dunkel) nach vorn (hell)
  for (let layer = 0; layer < 3; layer++) {
    for (const span of spans) {
      for (let d = rand(0, 5); d < span.length; d += rand(3, 6)) {
        const point = pointOnSpan(span, d / span.length);
        const direction = Math.atan(point.slope) + (rand() < 0.5 ? Math.PI : 0);
        drawTwig(g, rand, {
          x: point.x,
          y: point.y + rand(-3, 4),
          angle: direction + rand(-0.75, 0.75),
          length: rand(9, 17),
          needle: rand(5, 7.5),
          shade: 0.2 + layer * 0.27,
          snow: layer === 2 && rand() < 0.22,
        });
      }
    }
  }

  // Ilexbeeren in kleinen Gruppen
  for (const span of spans) {
    for (const t of [rand(0.12, 0.2), rand(0.58, 0.68)]) {
      const point = pointOnSpan(span, t);
      for (let i = 0; i < 3; i++) drawBerry(g, point.x + [-2.6, 2.4, 0.2][i], point.y + [1, 1.6, 4.6][i], rand(2, 2.5));
    }
  }
  return canvas;
}

function drawBerry(g, x, y, r) {
  const fill = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r);
  fill.addColorStop(0, "#ffb3a8");
  fill.addColorStop(0.3, "#d4202b");
  fill.addColorStop(1, "#5a070d");
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/* ---------- Christbaumkugeln ---------- */

/** Jede Kugel ist ein eigenes kleines Canvas, damit sie per CSS um ihren Faden schwingen kann. */
function buildBaubles(spans) {
  const rand = seededRandom(57);
  let tone = 0;
  return spans.flatMap((span) =>
    [0.28, 0.5, 0.76].map((position) => {
      const point = pointOnSpan(span, position + rand(-0.05, 0.05));
      const radius = rand(6, 9);
      const thread = rand(4, 11);
      const width = Math.ceil(radius * 2 + 6);
      const { canvas, g } = createLayer(width, Math.ceil(thread + radius * 2.5 + 4));
      g.strokeStyle = "rgba(220, 196, 140, 0.7)";
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(width / 2, 0);
      g.lineTo(width / 2, thread);
      g.stroke();
      tone = (tone + 1 + Math.floor(rand(0, BAUBLE_TONES.length - 1))) % BAUBLE_TONES.length;
      drawBauble(g, width / 2, thread + radius * 1.45, radius, BAUBLE_TONES[tone]);

      canvas.className = "bauble";
      canvas.style.left = `${(point.x - width / 2).toFixed(1)}px`;
      canvas.style.top = `${(point.y + 2).toFixed(1)}px`;
      canvas.style.setProperty("--swing", `${rand(2, 4.5).toFixed(1)}deg`);
      canvas.style.setProperty("--duration", `${rand(2.6, 4.2).toFixed(2)}s`);
      canvas.style.setProperty("--delay", `${(-rand(0, 4)).toFixed(2)}s`);
      return canvas;
    }),
  );
}
