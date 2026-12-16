import { onFirstVisible, prefersReducedMotion, restartAnimation } from "../utils/dom.js";
import { animateWhileVisible, createLayer, drawConifer, drawGlow, drawHouse, gradient, seededRandom } from "../utils/winter-art.js";

// Schneekugel: Ein Klick schüttelt sie, dann wirbelt der Schnee auf und sinkt langsam zurück.
const WIDTH = 320;
const HEIGHT = 340;
const GLASS = { x: WIDTH / 2, y: 144, r: 128 };
const FLOOR = GLASS.y + 62;
const FLAKES = 240;
// Wie stark das Wasser die Flocken bremst
const DRAG = 1.7;

const random = (min, max) => min + Math.random() * (max - min);

export function createSnowGlobe() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "snow-globe";
  button.setAttribute("aria-label", prefersReducedMotion ? "Schneekugel" : "Schneekugel schütteln");
  button.disabled = prefersReducedMotion;
  const canvas = document.createElement("canvas");
  button.append(canvas);

  const output = createLayer(WIDTH, HEIGHT, canvas);
  const inside = createLayer(WIDTH, HEIGHT);
  const outside = createLayer(WIDTH, HEIGHT);
  drawInside(inside.g);
  drawOutside(outside.g);

  const flakes = Array.from({ length: FLAKES }, () => {
    const x = random(-100, 100);
    return { x, y: floorAt(x), vx: 0, vy: 0, size: random(0.8, 2.3), phase: random(0, 6.3), settled: true };
  });

  /** Verteilt den Schnee im ganzen Glas: Jede Flocke bekommt den Schwung bis zu einem zufälligen Ziel. */
  function shake() {
    for (const flake of flakes) {
      const angle = random(0, Math.PI * 2);
      const radius = (GLASS.r - 12) * Math.sqrt(Math.random());
      flake.vx = (Math.cos(angle) * radius - flake.x) * DRAG * 1.1;
      flake.vy = (Math.sin(angle) * radius - 14 - flake.y) * DRAG * 1.1;
      flake.settled = false;
    }
    restartAnimation(button, "is-shaking");
  }
  function floorAt(x) {
    return FLOOR - GLASS.y + 9 + 5 * Math.sin(x * 0.04) + random(-1, 7);
  }

  function update(time, dt) {
    const damping = Math.exp(-DRAG * dt);
    for (const flake of flakes) {
      if (flake.settled) continue;
      // Träges Wasser: bremst schnell, danach sinken große Flocken schneller als kleine und pendeln dabei.
      flake.vx += Math.sin(time * 1.1 + flake.phase) * 26 * dt;
      flake.vy += (16 + flake.size * 16) * dt;
      flake.vx *= damping;
      flake.vy *= damping;
      flake.x += flake.vx * dt;
      flake.y += flake.vy * dt;

      const distance = Math.hypot(flake.x, flake.y);
      const limit = GLASS.r - 8;
      if (distance > limit) {
        const nx = flake.x / distance;
        const ny = flake.y / distance;
        const outward = flake.vx * nx + flake.vy * ny;
        flake.x = nx * limit;
        flake.y = ny * limit;
        if (outward > 0) {
          flake.vx -= outward * 1.4 * nx;
          flake.vy -= outward * 1.4 * ny;
        }
      }
      if (flake.vy > 0 && flake.y > FLOOR - GLASS.y + 8) {
        flake.y = floorAt(flake.x);
        flake.settled = true;
      }
    }
  }

  function draw(time, dt) {
    update(time, dt);
    const { g } = output;
    g.clearRect(0, 0, WIDTH, HEIGHT);
    g.drawImage(inside.canvas, 0, 0, WIDTH, HEIGHT);
    g.fillStyle = "#f4f8fd";
    for (const flake of flakes) {
      // Zum Rand hin abdunkeln, dort ist das Glas dicker.
      g.globalAlpha = 0.95 - 0.5 * (Math.hypot(flake.x, flake.y) / GLASS.r) ** 4;
      g.beginPath();
      g.arc(GLASS.x + flake.x, GLASS.y + flake.y, flake.size, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.drawImage(outside.canvas, 0, 0, WIDTH, HEIGHT);
  }

  animateWhileVisible(button, draw, 60);
  if (!prefersReducedMotion) {
    button.addEventListener("click", shake);
    onFirstVisible(button, shake, { threshold: 0.6 });
  }
  return button;
}

/* ---------- Winterszene in der Kugel ---------- */

function drawInside(g) {
  const { x, y, r } = GLASS;
  const rand = seededRandom(5);
  g.save();
  g.beginPath();
  g.arc(x, y, r - 1, 0, Math.PI * 2);
  g.clip();

  g.fillStyle = gradient(g, [0, y - r, 0, FLOOR], [[0, "#0a1830"], [0.55, "#1d3a66"], [1, "#5577a6"]]);
  g.fillRect(0, 0, WIDTH, HEIGHT);
  drawGlow(g, x + 42, y - 62, 70, "214, 228, 255", 0.35);
  g.fillStyle = "#eef3fc";
  g.beginPath();
  g.arc(x + 42, y - 62, 11, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 45; i++) {
    g.fillStyle = `rgba(255, 255, 255, ${rand(0.2, 0.8).toFixed(2)})`;
    g.fillRect(x + rand(-r, r), y + rand(-r, 0), 1, 1);
  }

  // Hinterer Hügel mit kleinen Tannen
  g.fillStyle = "#7f9bc2";
  g.beginPath();
  g.ellipse(x - 34, FLOOR + 22, 130, 44, 0, 0, Math.PI * 2);
  g.fill();
  for (const [dx, dy, height] of [[-84, -12, 46], [-62, -18, 58], [72, -8, 50], [92, -2, 40], [26, -15, 44]]) {
    drawConifer(g, rand, { x: x + dx, y: FLOOR + dy, height, snow: 0.6, shade: 0.4 });
  }

  // Vorderer Schnee, Haus und große Tannen
  const ground = gradient(g, [0, FLOOR - 12, 0, y + r], [[0, "#e6eef8"], [0.5, "#a9bfdb"], [1, "#5a7398"]]);
  g.fillStyle = ground;
  g.beginPath();
  g.ellipse(x, FLOOR + 52, 170, 60, 0, 0, Math.PI * 2);
  g.fill();
  const { windows } = drawHouse(g, rand, { x: x - 48, y: FLOOR + 10, width: 92, wall: "#6a4a35" });
  g.fillStyle = "#dce7f4";
  g.beginPath();
  g.ellipse(x, FLOOR + 12, 58, 5, -0.04, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.globalCompositeOperation = "lighter";
  for (const window of windows) drawGlow(g, window.x, window.y, 26, "255, 160, 70", 0.4);
  drawGlow(g, x - 14, FLOOR + 18, 46, "255, 160, 80", 0.28);
  g.restore();
  drawConifer(g, rand, { x: x - 72, y: FLOOR + 22, height: 92, snow: 0.6, shade: 0.55 });
  drawConifer(g, rand, { x: x + 70, y: FLOOR + 20, height: 108, snow: 0.6, shade: 0.55 });
  g.restore();
}

/* ---------- Glas und Sockel ---------- */

function drawOutside(g) {
  const { x, y, r } = GLASS;
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.clip();

  // Dickeres Glas am Rand
  const rim = g.createRadialGradient(x, y, r * 0.72, x, y, r);
  rim.addColorStop(0, "rgba(10, 20, 40, 0)");
  rim.addColorStop(0.7, "rgba(8, 16, 34, 0.38)");
  rim.addColorStop(0.93, "rgba(150, 184, 226, 0.4)");
  rim.addColorStop(1, "rgba(226, 238, 255, 0.75)");
  g.fillStyle = rim;
  g.fillRect(x - r, y - r, r * 2, r * 2);

  // Fensterspiegelung oben links, der Wölbung folgend und durch Sprossen geteilt
  const pane = (from, to, inner, outer, alpha) => {
    g.beginPath();
    g.arc(x, y, r * outer, from, to);
    g.arc(x, y, r * inner, to, from, true);
    g.closePath();
    g.fillStyle = gradient(g, [x - r * 0.8, y - r * 0.8, x - r * 0.2, y - r * 0.2], [[0, `rgba(255, 255, 255, ${alpha})`], [1, "rgba(255, 255, 255, 0.04)"]]);
    g.fill();
  };
  pane(3.5, 3.88, 0.8, 0.9, 0.34);
  pane(3.92, 4.3, 0.8, 0.9, 0.34);
  pane(3.53, 3.87, 0.66, 0.78, 0.2);
  pane(3.91, 4.24, 0.66, 0.78, 0.2);
  // Gegenlicht unten rechts
  drawGlow(g, x + r * 0.78, y + r * 0.5, 46, "255, 222, 178", 0.22);
  g.restore();

  drawBase(g);
}

function drawBase(g) {
  const { x } = GLASS;
  const top = GLASS.y + 102;
  const layers = [
    [84, 96, top, 12],
    [94, 94, top + 12, 34],
    [104, 112, top + 46, 22],
  ];
  g.save();
  g.translate(x, top + 72);
  g.scale(1, 0.14);
  drawGlow(g, 0, 0, 150, "0, 0, 0", 0.95);
  g.restore();

  const wood = [[0, "#1f0f07"], [0.14, "#5b3018"], [0.32, "#a8683a"], [0.46, "#7d4725"], [0.75, "#40200f"], [1, "#150903"]];
  for (const [topRadius, bottomRadius, y, height] of layers) {
    g.beginPath();
    g.moveTo(x - topRadius, y);
    g.lineTo(x - bottomRadius, y + height);
    g.ellipse(x, y + height, bottomRadius, bottomRadius * 0.09, 0, Math.PI, 0, true);
    g.lineTo(x + topRadius, y);
    g.ellipse(x, y, topRadius, topRadius * 0.09, 0, 0, Math.PI);
    g.closePath();
    g.fillStyle = gradient(g, [x - bottomRadius, 0, x + bottomRadius, 0], wood);
    g.fill();
    // Maserung und Lichtkante
    g.save();
    g.clip();
    const rand = seededRandom(Math.round(y));
    g.lineWidth = 0.7;
    for (let i = 0; i < height * 0.8; i++) {
      const line = y + rand(0, height + 8);
      g.strokeStyle = rand() < 0.5 ? "rgba(20, 8, 2, 0.28)" : "rgba(226, 160, 100, 0.12)";
      g.beginPath();
      g.ellipse(x, line, bottomRadius, bottomRadius * 0.09, 0, rand(0, 1), rand(1.6, Math.PI));
      g.stroke();
    }
    g.restore();
    g.strokeStyle = "rgba(255, 206, 150, 0.28)";
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(x, y + 0.6, topRadius, topRadius * 0.09, 0, 0.5, Math.PI - 0.3);
    g.stroke();
  }

  // Messingschild
  const plate = { x: x - 40, y: top + 24, width: 80, height: 20 };
  g.fillStyle = gradient(g, [plate.x, plate.y, plate.x + plate.width, plate.y + plate.height], [[0, "#8a6424"], [0.3, "#f1d791"], [0.5, "#c79b45"], [0.75, "#e6c576"], [1, "#6f4d17"]]);
  g.beginPath();
  g.roundRect(plate.x, plate.y, plate.width, plate.height, 3);
  g.fill();
  g.strokeStyle = "rgba(60, 36, 6, 0.6)";
  g.lineWidth = 0.8;
  g.stroke();
  g.font = '600 12px "Space Grotesk", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "rgba(255, 244, 208, 0.7)";
  g.fillText("DropzZ", x, plate.y + plate.height / 2 + 1.4);
  g.fillStyle = "#3d2708";
  g.fillText("DropzZ", x, plate.y + plate.height / 2 + 0.6);
}
