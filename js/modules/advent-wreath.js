import { BAUBLE_TONES, animateWhileVisible, createLayer, drawBauble, drawFlame, drawGlow, drawTwig, gradient, seededRandom } from "../utils/winter-art.js";

// Adventskranz: Es brennen so viele Kerzen, wie schon Adventssonntage waren.
const WIDTH = 500;
const HEIGHT = 340;
const CENTER = { x: WIDTH / 2, y: 240 };
const RING = { x: 158, y: 50 };
const CANDLE_WIDTH = 36;
const CANDLE_HEIGHT = 104;
const MELT_PER_WEEK = 11;
// Platz der Kerzen auf dem Kranz (Winkel), in der Reihenfolge, in der sie angezündet werden
const CANDLE_ANGLES = [3.49, 1.92, 5.06, 0.35];

/** Datum des 1. bis 4. Advents. Der vierte ist der letzte Sonntag vor dem 25. Dezember. */
export function adventSundays(year) {
  const fourth = 24 - new Date(year, 11, 24).getDay();
  return [21, 14, 7, 0].map((daysBefore) => new Date(year, 11, fourth - daysBefore));
}

export function createAdventWreath(litCount) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `Adventskranz, ${litCount} von 4 Kerzen brennen`);
  const output = createLayer(WIDTH, HEIGHT, canvas);
  const still = createLayer(WIDTH, HEIGHT);
  const wicks = drawWreath(still.g, litCount);

  animateWhileVisible(canvas, (time) => {
    const { g } = output;
    g.clearRect(0, 0, WIDTH, HEIGHT);
    g.drawImage(still.canvas, 0, 0, WIDTH, HEIGHT);
    for (const wick of wicks) drawFlame(g, wick.x, wick.y, 30, time, wick.seed);
  });
  return canvas;
}

function drawWreath(g, litCount) {
  const rand = seededRandom(33);
  const { x, y } = CENTER;

  g.save();
  g.translate(x, y + 24);
  g.scale(1, 0.26);
  drawGlow(g, 0, 0, 220, "0, 0, 0", 0.95);
  g.restore();

  const candles = CANDLE_ANGLES.map((angle, index) => ({
    x: x + Math.cos(angle) * RING.x,
    y: y + Math.sin(angle) * RING.y - 6,
    lit: index < litCount,
    // Früher angezündete Kerzen sind weiter heruntergebrannt.
    height: CANDLE_HEIGHT - Math.max(0, litCount - index) * MELT_PER_WEEK,
    seed: index * 2.1 + 1,
  }));

  drawGreenery(g, rand, Math.PI, Math.PI * 2);
  candles.filter((candle) => candle.y < y - 6).forEach((candle) => drawCandle(g, rand, candle));
  drawGreenery(g, rand, 0, Math.PI);
  candles.filter((candle) => candle.y >= y - 6).forEach((candle) => drawCandle(g, rand, candle));
  // Zweige vor den Kerzenfüßen, damit die Kerzen im Grün stecken
  for (const candle of candles) {
    for (let i = 0; i < 16; i++) {
      drawTwig(g, rand, { x: candle.x + rand(-24, 24), y: candle.y + rand(3, 11), angle: rand(0, 1) < 0.5 ? rand(-0.5, 0.4) : Math.PI + rand(-0.4, 0.5), length: rand(14, 24), needle: 9, shade: rand(0.55, 0.85) });
    }
  }
  drawDecoration(g, rand);

  // Kerzenschein, nur dort, wo schon etwas gezeichnet ist
  g.save();
  g.globalCompositeOperation = "source-atop";
  for (const candle of candles) if (candle.lit) drawGlow(g, candle.x, candle.y - 10, 100, "255, 158, 66", 0.34);
  g.restore();
  return candles.filter((candle) => candle.lit).map((candle) => ({ x: candle.x, y: candle.y - candle.height - 7, seed: candle.seed }));
}

/** Tannengrün als Ring: Zweige liegen rund um einen Schlauch, hinten zuerst. */
function drawGreenery(g, rand, from, to) {
  const twigs = Array.from({ length: 420 }, () => ({ a: rand(from, to), b: rand(-0.9, Math.PI + 0.5) }));
  const depth = ({ a, b }) => Math.sin(a) * 3 - Math.cos(b) * Math.sin(a) + Math.sin(b);
  twigs.sort((one, two) => depth(one) - depth(two));
  for (const { a, b } of twigs) {
    const tubeX = Math.cos(b) * 26;
    const px = CENTER.x + Math.cos(a) * (RING.x + tubeX);
    const py = CENTER.y + Math.sin(a) * (RING.y + tubeX * 0.42) - Math.sin(b) * 17;
    const tangent = Math.atan2(Math.cos(a) * RING.y, -Math.sin(a) * RING.x);
    drawTwig(g, rand, {
      x: px,
      y: py,
      angle: tangent + rand(-0.85, 0.85),
      length: rand(16, 30),
      needle: rand(8, 11),
      shade: 0.22 + Math.max(0, Math.sin(b)) * 0.5 + rand(0, 0.14),
    });
  }
}

function drawCandle(g, rand, { x, y, height, lit }) {
  const r = CANDLE_WIDTH / 2;
  const top = y - height;
  const tilt = r * 0.3;
  g.beginPath();
  g.moveTo(x - r, top);
  g.lineTo(x - r, y);
  g.ellipse(x, y, r, tilt, 0, Math.PI, 0, true);
  g.lineTo(x + r, top);
  g.closePath();
  g.fillStyle = gradient(g, [x - r, 0, x + r, 0], [[0, "#4d070c"], [0.2, "#a31a24"], [0.36, "#d8444a"], [0.55, "#ab1c26"], [0.85, "#620b12"], [1, "#3a0408"]]);
  g.fill();

  // Das Wachs leuchtet oben durch, wenn die Kerze brennt.
  if (lit) {
    g.fillStyle = gradient(g, [0, top, 0, top + 46], [[0, "rgba(255, 150, 70, 0.85)"], [0.4, "rgba(255, 96, 50, 0.35)"], [1, "rgba(255, 80, 40, 0)"]]);
    g.fill();
  }

  // Rand und Wachssee
  g.fillStyle = lit ? "#ff9a5c" : "#c9383f";
  g.beginPath();
  g.ellipse(x, top, r, tilt, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = gradient(g, [0, top - tilt, 0, top + tilt], lit ? [[0, "#d2492f"], [1, "#ffc27c"]] : [[0, "#8d161e"], [1, "#b52932"]]);
  g.beginPath();
  g.ellipse(x, top + 0.8, r * 0.84, tilt * 0.78, 0, 0, Math.PI * 2);
  g.fill();

  if (lit) {
    for (let i = 0; i < 3; i++) {
      const dx = rand(-0.85, 0.85) * r;
      const start = top + Math.sqrt(1 - (dx / r) ** 2) * tilt;
      const length = rand(12, 34);
      g.strokeStyle = gradient(g, [0, start, 0, start + length], [[0, "#ff8a55"], [1, "#b8232b"]]);
      g.lineWidth = rand(2.4, 4);
      g.beginPath();
      g.moveTo(x + dx, start);
      g.lineTo(x + dx, start + length);
      g.stroke();
    }
  }

  g.strokeStyle = "#1b1310";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x, top + 1);
  g.quadraticCurveTo(x + 0.4, top - 5, x + (lit ? 0.6 : 1.8), top - 9);
  g.stroke();
}

function drawCone(g, x, y, size, rotation) {
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  for (let row = 0; row < 8; row++) {
    const t = row / 7;
    const width = size * (0.36 + 0.62 * Math.sin(Math.PI * (0.18 + t * 0.72)));
    const count = 5;
    for (let i = 0; i < count; i++) {
      const p = (i / (count - 1)) * 2 - 1;
      const cx = p * width * 0.52;
      const cy = (t - 0.5) * size * 1.7 + Math.abs(p) * size * 0.08;
      g.fillStyle = gradient(g, [0, cy - size * 0.14, 0, cy + size * 0.16], [[0, "#2d1c10"], [0.6, "#7b5433"], [1, "#b58a5c"]]);
      g.beginPath();
      g.ellipse(cx, cy, size * 0.19, size * 0.14, p * 0.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function drawDecoration(g, rand) {
  const at = (angle, lift) => [CENTER.x + Math.cos(angle) * (RING.x + 4), CENTER.y + Math.sin(angle) * (RING.y + 6) - lift];
  for (const [angle, rotation] of [[1.12, 0.5], [2.62, -0.7]]) drawCone(g, ...at(angle, 6), 17, rotation);
  for (const [angle, tone, radius] of [[1.42, 1, 12], [2.3, 0, 13], [2.98, 1, 10], [0.02, 2, 11], [0.78, 0, 12]]) {
    drawBauble(g, ...at(angle, 4), radius, BAUBLE_TONES[tone]);
  }
  for (const angle of [1.6, 2.46, 0.6]) {
    const [bx, by] = at(angle, 10);
    for (let i = 0; i < 5; i++) {
      const cx = bx + rand(-8, 8);
      const cy = by + rand(-5, 6);
      const berry = g.createRadialGradient(cx - 1.2, cy - 1.4, 0, cx, cy, 3.6);
      berry.addColorStop(0, "#ffc0b4");
      berry.addColorStop(0.3, "#d4202b");
      berry.addColorStop(1, "#57070c");
      g.fillStyle = berry;
      g.beginPath();
      g.arc(cx, cy, 3.6, 0, Math.PI * 2);
      g.fill();
    }
  }
}
