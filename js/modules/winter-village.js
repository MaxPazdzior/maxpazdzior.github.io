import { allGiftsOpened, gifts } from "../data/gifts.js";
import { onFirstVisible, prefersReducedMotion, select } from "../utils/dom.js";
import {
  BAUBLE_TONES,
  animateWhileVisible,
  createLayer,
  createSoftSprite,
  drawBauble,
  drawConifer,
  drawGlow,
  drawHouse,
  gradient,
  polygon,
  seededRandom,
} from "../utils/winter-art.js";

// Winterdorf am Seitenende: Hügel, beleuchtete Häuser und eine Dampflok, die ab und zu vorbeifährt.
// In der Weihnachtszeit stehen davor ein geschmückter Baum und Geschenke zum Auspacken.
const TRAIN_SPEED = 62;
const TRAIN_LENGTH = 300;
const TRAIN_FIRST_DELAY = 1.5;
const TRAIN_PAUSE = [14, 26];
const MAX_SMOKE = 160;
const LIGHT_COLORS = ["255, 92, 70", "255, 190, 80", "90, 220, 130", "96, 152, 255", "255, 224, 170"];

const random = (min, max) => min + Math.random() * (max - min);

export function initWinterVillage({ christmas }) {
  const footer = select(".site-footer");
  if (!footer) return;
  const scene = document.createElement("div");
  scene.className = "winter-scene";
  scene.innerHTML = `<canvas aria-hidden="true"></canvas>`;
  footer.before(scene);

  const canvas = select("canvas", scene);
  const giftLayer = christmas ? createGifts(scene) : null;
  let view = null;

  const build = () => {
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (view && view.width === width && view.height === height) return false;
    view = createView(canvas, width, height, christmas);
    giftLayer?.place(view.tree, view.scale);
    return true;
  };

  // Erst zeichnen, wenn man in die Nähe scrollt, das hält den Seitenstart schnell.
  onFirstVisible(
    scene,
    () => {
      build();
      animateWhileVisible(scene, (time, dt) => view.draw(time, dt));
      addEventListener("resize", () => build() && prefersReducedMotion && view.draw(0, 0), { passive: true });
    },
    { rootMargin: "700px" },
  );
}

/* ---------- Landschaft ---------- */

function createRidge(rand, base, amplitude) {
  const waves = Array.from({ length: 4 }, (_, i) => [amplitude / (i + 1), rand(0.003, 0.006) * (i + 1), rand(0, 6.3)]);
  return (x) => waves.reduce((y, [size, frequency, phase]) => y + size * 0.5 * Math.sin(x * frequency + phase), base);
}

function fillRidge(g, width, height, ridge, fill) {
  g.beginPath();
  g.moveTo(0, height);
  for (let x = 0; x <= width + 4; x += 4) g.lineTo(x, ridge(x));
  g.lineTo(width + 4, height);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

/** Nach unten in den Seitenhintergrund ausblenden. */
function fadeBottom(g, width, height) {
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = gradient(g, [0, height * 0.84, 0, height], [[0, "rgba(0, 0, 0, 0)"], [1, "#000"]]);
  g.fillRect(0, height * 0.84, width, height * 0.16 + 1);
  g.restore();
}

function createView(canvas, width, height, christmas) {
  const scale = height / 400;
  const wide = width > 760;
  const rand = seededRandom(12);
  const output = createLayer(width, height, canvas);
  const back = createLayer(width, height);
  const front = createLayer(width, height);
  const trackY = height * 0.765;
  const chimneys = [];

  drawBackground(back.g, rand, { width, height, scale, wide, trackY, chimneys });
  fadeBottom(back.g, width, height);
  const tree = { x: width * (wide ? 0.8 : 0.7), y: height * 0.9, height: height * (wide ? 0.76 : 0.64) };
  const lights = drawForeground(front.g, rand, { width, height, scale, wide, trackY, tree, christmas });
  fadeBottom(front.g, width, height);

  const smokeSprite = createSoftSprite("186, 202, 224");
  const lightSprites = LIGHT_COLORS.map((color) => createSoftSprite(color));
  const smoke = [];
  const train = { x: null, wait: TRAIN_FIRST_DELAY, puff: 0 };
  let chimneyTimer = 0;

  const addSmoke = (puff) => smoke.length < MAX_SMOKE && smoke.push({ age: 0, ...puff });

  function updateTrain(dt) {
    if (train.x === null) {
      train.wait -= dt;
      if (train.wait <= 0) train.x = -10;
      return;
    }
    train.x += TRAIN_SPEED * scale * dt;
    train.puff -= dt;
    if (train.puff <= 0) {
      train.puff = 0.11;
      addSmoke({ x: train.x - 12 * scale, y: trackY - 35 * scale, vx: random(4, 12), vy: -random(16, 26), size: 4 * scale, grow: 11 * scale, life: random(2, 3.2), alpha: 0.5 });
    }
    if (train.x - TRAIN_LENGTH * scale > width) {
      train.x = null;
      train.wait = random(...TRAIN_PAUSE);
    }
  }

  function updateSmoke(dt) {
    chimneyTimer -= dt;
    if (chimneyTimer <= 0) {
      chimneyTimer = 0.45;
      for (const chimney of chimneys) addSmoke({ x: chimney.x, y: chimney.y, vx: random(1, 5), vy: -random(7, 12), size: 2 * scale, grow: 3.4 * scale, life: random(3.5, 5), alpha: 0.24 });
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const puff = smoke[i];
      puff.age += dt;
      if (puff.age >= puff.life) {
        smoke.splice(i, 1);
        continue;
      }
      puff.vy *= Math.exp(-0.5 * dt);
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
    }
  }

  function draw(time, dt) {
    const { g } = output;
    updateTrain(dt);
    updateSmoke(dt);
    g.clearRect(0, 0, width, height);
    g.drawImage(back.canvas, 0, 0, width, height);
    if (train.x !== null) drawTrain(g, train.x, trackY, scale);
    else if (prefersReducedMotion) drawTrain(g, width * 0.5, trackY, scale);
    for (const puff of smoke) {
      const t = puff.age / puff.life;
      const size = puff.size + puff.grow * Math.sqrt(puff.age);
      g.globalAlpha = puff.alpha * Math.min(1, puff.age * 6) * (1 - t) ** 1.4;
      g.drawImage(smokeSprite, puff.x - size, puff.y - size, size * 2, size * 2);
    }
    g.globalAlpha = 1;
    g.drawImage(front.canvas, 0, 0, width, height);

    g.globalCompositeOperation = "lighter";
    for (const light of lights) {
      const shimmer = 0.72 + 0.28 * Math.sin(time * light.speed + light.phase);
      const size = light.size * scale;
      g.globalAlpha = shimmer * 0.85;
      g.drawImage(lightSprites[light.color], light.x - size, light.y - size, size * 2, size * 2);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  return { width, height, scale, tree, draw };
}

function drawBackground(g, rand, { width, height, scale, wide, trackY, chimneys }) {
  // Nachthimmel, der nach oben in die Seite übergeht
  g.fillStyle = gradient(g, [0, 0, 0, height * 0.7], [[0, "rgba(20, 34, 58, 0)"], [0.6, "rgba(24, 42, 72, 0.75)"], [1, "#2c4469"]]);
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < width / 14; i++) {
    const y = rand(0.04, 0.5) * height;
    g.fillStyle = `rgba(226, 236, 255, ${(rand(0.15, 0.75) * (1 - y / height)).toFixed(2)})`;
    g.beginPath();
    g.arc(rand(0, width), y, rand(0.4, 1.1), 0, Math.PI * 2);
    g.fill();
  }

  // Berge in der Ferne, dann Waldrand im Dunst
  fillRidge(g, width, height, createRidge(rand, height * 0.45, 62 * scale), gradient(g, [0, height * 0.32, 0, height * 0.62], [[0, "#46608a"], [1, "#2a4064"]]));
  const forest = createRidge(rand, height * 0.55, 26 * scale);
  for (let x = -10; x < width + 10; x += rand(4, 9) * scale) {
    const size = rand(16, 34) * scale;
    const y = forest(x) + 6 * scale;
    const tone = rand(0, 10);
    polygon(g, [[x - size * 0.2, y], [x, y - size], [x + size * 0.2, y]], `rgb(${24 + tone}, ${40 + tone}, ${62 + tone})`);
  }
  g.fillStyle = gradient(g, [0, height * 0.42, 0, height * 0.64], [[0, "rgba(110, 142, 186, 0)"], [1, "rgba(110, 142, 186, 0.38)"]]);
  g.fillRect(0, height * 0.42, width, height * 0.22);

  // Dorfhügel
  const hill = createRidge(rand, height * 0.625, 20 * scale);
  fillRidge(g, width, height, hill, gradient(g, [0, height * 0.58, 0, height * 0.82], [[0, "#93aacb"], [0.5, "#6680a6"], [1, "#48607f"]]));

  const walls = ["#5b4433", "#6d5a48", "#4b3a31", "#70493a", "#59503f"];
  const places = wide ? [0.07, 0.17, 0.27, 0.385, 0.475, 0.575, 0.66, 0.93] : [0.04, 0.27, 0.52, 0.84];
  const churchIndex = wide ? 3 : 1;
  const treeSprites = Array.from({ length: 4 }, (_, i) => createTreeSprite(40 + i));
  const placeTree = (x, y, size) => {
    const sprite = treeSprites[Math.floor(rand(0, treeSprites.length))];
    g.drawImage(sprite, x - size * 0.4, y - size, size * 0.8, size);
  };

  const allWindows = [];
  places.forEach((place, index) => {
    const church = index === churchIndex;
    const size = (church ? 84 : rand(62, 80)) * scale;
    const x = place * width;
    const y = hill(x + size / 2) + rand(8, 22) * scale;
    placeTree(x - rand(6, 16) * scale, y - 2 * scale, rand(48, 70) * scale);
    placeTree(x + size * rand(1, 1.15), y - 5 * scale, rand(38, 62) * scale);
    g.fillStyle = "rgba(20, 34, 60, 0.35)";
    g.beginPath();
    g.ellipse(x + size * 0.55, y, size * 0.62, size * 0.06, 0, 0, Math.PI * 2);
    g.fill();
    const { windows, chimney } = drawHouse(g, rand, { x, y, width: size, wall: church ? "#8a8073" : walls[index % walls.length], church });
    // Schneeverwehung am Sockel
    g.fillStyle = "#9db3d0";
    g.beginPath();
    g.ellipse(x + size * 0.5, y + size * 0.035, size * 0.6, size * 0.05, -0.04, 0, Math.PI * 2);
    g.fill();
    if (chimney && index % 2 === 0) chimneys.push(chimney);
    allWindows.push(...windows.map((window) => ({ ...window, ground: y })));
  });

  // Fensterlicht: Schein am Glas und warmer Fleck auf dem Schnee
  g.save();
  g.globalCompositeOperation = "lighter";
  for (const window of allWindows) {
    drawGlow(g, window.x, window.y, window.size * 2.6, "255, 160, 70", 0.34);
    g.save();
    g.translate(window.x, window.ground + 7 * scale);
    g.scale(1, 0.3);
    drawGlow(g, 0, 0, 24 * scale, "255, 160, 80", 0.3);
    g.restore();
  }
  g.restore();

  // Bahndamm mit Schwellen und Schienen
  g.fillStyle = gradient(g, [0, trackY - 4 * scale, 0, trackY + 22 * scale], [[0, "#8da5c6"], [1, "#4b6283"]]);
  g.fillRect(0, trackY - 1.5 * scale, width, height - trackY);
  g.fillStyle = "#2b2622";
  for (let x = 0; x < width; x += 6 * scale) g.fillRect(x, trackY + 0.6 * scale, 2.6 * scale, 1.8 * scale);
  g.fillStyle = "#59636f";
  g.fillRect(0, trackY, width, 1.1 * scale);
}

function createTreeSprite(seed) {
  const { canvas, g } = createLayer(112, 140);
  drawConifer(g, seededRandom(seed), { x: 56, y: 138, height: 136, snow: 0.7, shade: 0.42 });
  return canvas;
}

/* ---------- Vordergrund mit Weihnachtsbaum ---------- */

function drawForeground(g, rand, { width, height, scale, wide, trackY, tree, christmas }) {
  const ground = createRidge(rand, trackY + 22 * scale, 13 * scale);
  const groundY = (x) => Math.max(ground(x), trackY + 6 * scale);
  fillRidge(g, width, height, groundY, gradient(g, [0, trackY, 0, height], [[0, "#c3d3e7"], [0.35, "#8aa1c0"], [1, "#3a4d68"]]));

  // Weiche Mulden und glitzernde Kristalle im Schnee
  for (let i = 0; i < width / 60; i++) {
    const x = rand(0, width);
    g.fillStyle = `rgba(${rand() < 0.5 ? "232, 241, 252" : "64, 86, 120"}, 0.1)`;
    g.beginPath();
    g.ellipse(x, groundY(x) + rand(14, 60) * scale, rand(30, 90) * scale, rand(3, 8) * scale, rand(-0.05, 0.05), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#fff";
  for (let i = 0; i < width / 5; i++) {
    const x = rand(0, width);
    g.globalAlpha = rand(0.15, 0.8);
    g.fillRect(x, groundY(x) + rand(3, 70) * scale, 0.9, 0.9);
  }
  g.globalAlpha = 1;

  const conifers = wide ? [[0.035, 0.6], [0.1, 0.42], [0.965, 0.54], [0.32, 0.26]] : [[0.02, 0.46], [0.16, 0.3]];
  for (const [place, size] of conifers) {
    const x = place * width;
    const y = groundY(x) + 20 * scale;
    drawTreeShadow(g, x, y, size * height);
    drawConifer(g, rand, { x, y, height: size * height, snow: 0.72, shade: 0.5 });
  }
  return christmas ? drawChristmasTree(g, rand, tree, scale) : [];
}

function drawTreeShadow(g, x, y, size) {
  g.save();
  g.translate(x, y);
  g.scale(1, 0.16);
  drawGlow(g, 0, 0, size * 0.42, "14, 24, 44", 0.95);
  g.restore();
}

/** Zeichnet Baum, Kugeln und Stern. Gibt die Lichter zurück, sie funkeln in jedem Bild neu. */
function drawChristmasTree(g, rand, { x, y, height }, scale) {
  drawTreeShadow(g, x, y, height);
  // Warmes Licht auf dem Schnee rund um den Baum
  g.save();
  g.globalCompositeOperation = "lighter";
  g.translate(x, y);
  g.scale(1, 0.24);
  drawGlow(g, 0, 0, height * 0.62, "255, 168, 84", 0.5);
  g.restore();

  const tips = drawConifer(g, rand, { x, y, height, spread: 0.31, snow: 0.16, shade: 0.72 });
  const used = [];
  const take = (count, distance) => {
    const result = [];
    for (let tries = 0; tries < count * 30 && result.length < count; tries++) {
      const tip = tips[Math.floor(rand(0, tips.length))];
      if (tip.y < y - height * 0.93 || tip.y > y - height * 0.1 || used.some((other) => Math.hypot(other.x - tip.x, other.y - tip.y) < distance)) continue;
      used.push(tip);
      result.push(tip);
    }
    return result;
  };

  take(26, 17 * scale).forEach((tip, i) => drawBauble(g, tip.x, tip.y + 5 * scale, rand(4.2, 6.4) * scale, BAUBLE_TONES[i % BAUBLE_TONES.length]));
  const lights = take(90, 8 * scale).map((tip, i) => {
    g.fillStyle = `rgb(${LIGHT_COLORS[i % LIGHT_COLORS.length]})`;
    g.beginPath();
    g.arc(tip.x, tip.y, 1.3 * scale, 0, Math.PI * 2);
    g.fill();
    return { x: tip.x, y: tip.y, color: i % LIGHT_COLORS.length, size: rand(6, 10), speed: rand(0.6, 2.4), phase: rand(0, 6.3) };
  });

  drawStar(g, x, y - height - 5 * scale, 13 * scale);
  lights.push({ x, y: y - height - 5 * scale, color: 4, size: 34, speed: 1.1, phase: 0 });
  return lights;
}

/** Stern mit hellen und dunklen Facetten, wie gefaltetes Metall. */
function drawStar(g, x, y, r) {
  const point = (i, radius) => [x + Math.sin((i * Math.PI) / 5) * radius, y - Math.cos((i * Math.PI) / 5) * radius];
  for (let i = 0; i < 10; i++) {
    const outer = i % 2 === 0;
    polygon(g, [[x, y], point(i, outer ? r : r * 0.42), point(i + 1, outer ? r * 0.42 : r)], outer ? "#ffe9ae" : "#c98f2c");
  }
}

/* ---------- Dampflok ---------- */

function drawWheel(g, x, r, rotation, spokes) {
  g.fillStyle = "#15181c";
  g.beginPath();
  g.arc(x, -r, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#a3312e";
  g.lineWidth = r * 0.2;
  g.beginPath();
  g.arc(x, -r, r * 0.72, 0, Math.PI * 2);
  for (let i = 0; i < spokes; i++) {
    const a = rotation + (i * Math.PI * 2) / spokes;
    g.moveTo(x, -r);
    g.lineTo(x + Math.cos(a) * r * 0.7, -r + Math.sin(a) * r * 0.7);
  }
  g.stroke();
}

function drawCar(g, rotation) {
  g.fillStyle = "#14171b";
  g.fillRect(-61, -9, 60, 3);
  g.fillStyle = gradient(g, [0, -27, 0, -8], [[0, "#8c2b2b"], [0.25, "#6f1f22"], [1, "#35090d"]]);
  g.fillRect(-60, -27, 58, 19);
  g.fillStyle = "#c9a254";
  g.fillRect(-60, -13.6, 58, 0.7);
  g.fillRect(-60, -24.6, 58, 0.5);
  for (let i = 0; i < 7; i++) {
    const x = -57.4 + i * 8;
    g.fillStyle = gradient(g, [0, -23, 0, -15], [[0, "#ffc766"], [0.5, "#ffeab8"], [1, "#f3a545"]]);
    g.fillRect(x, -23, 5.6, 7.6);
    if (i % 3 !== 1) {
      g.fillStyle = "rgba(72, 34, 16, 0.75)";
      g.beginPath();
      g.arc(x + 2.8, -18.6, 1.3, 0, Math.PI * 2);
      g.fillRect(x + 1, -17.6, 3.6, 2.2);
      g.fill();
    }
  }
  // Gewölbtes Dach mit Schnee
  g.fillStyle = "#23272d";
  g.fillRect(-61.5, -28.6, 61, 2);
  g.fillStyle = gradient(g, [0, -33, 0, -28], [[0, "#eaf1fa"], [1, "#9db1cc"]]);
  g.beginPath();
  g.moveTo(-61, -28.4);
  g.quadraticCurveTo(-58, -32.4, -46, -32.2);
  g.lineTo(-16, -32.4);
  g.quadraticCurveTo(-4, -32.2, -1, -28.4);
  g.closePath();
  g.fill();
  for (const x of [-53, -45, -17, -9]) drawWheel(g, x, 3.5, rotation * 2, 5);
}

function drawTrain(g, x, y, scale) {
  const rotation = x / (6.8 * scale);
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);

  // Licht aus den Fenstern auf dem Bahndamm und Lichtkegel nach vorn
  g.save();
  g.globalCompositeOperation = "lighter";
  g.fillStyle = gradient(g, [0, 1, 0, 13], [[0, "rgba(255, 178, 90, 0.34)"], [1, "rgba(255, 178, 90, 0)"]]);
  g.fillRect(-286, 1, 200, 12);
  const beam = g.createRadialGradient(0, -21, 0, 0, -21, 130);
  beam.addColorStop(0, "rgba(255, 232, 180, 0.5)");
  beam.addColorStop(1, "rgba(255, 232, 180, 0)");
  polygon(g, [[-1, -22], [130, -38], [130, 8], [-1, -19]], beam);
  g.restore();

  for (let i = 0; i < 3; i++) {
    g.save();
    g.translate(-88 - i * 64, 0);
    drawCar(g, rotation);
    g.restore();
  }

  // Tender mit Kohle
  g.fillStyle = "#14171b";
  g.fillRect(-88, -9, 88, 2.4);
  g.fillStyle = gradient(g, [0, -23, 0, -8], [[0, "#3a5a50"], [0.4, "#223a33"], [1, "#0c1512"]]);
  g.fillRect(-85, -23, 22, 15);
  g.fillStyle = "#0d0f11";
  g.beginPath();
  g.ellipse(-74, -23, 10, 3.4, 0, Math.PI, 0);
  g.fill();
  for (const wheel of [-81, -74, -67]) drawWheel(g, wheel, 3.4, rotation * 2, 5);

  // Führerhaus
  g.fillStyle = gradient(g, [0, -33, 0, -9], [[0, "#416357"], [0.5, "#274239"], [1, "#0e1814"]]);
  g.fillRect(-61, -33, 17, 24);
  g.fillStyle = gradient(g, [0, -30, 0, -21], [[0, "#ffc05c"], [1, "#ffe3a6"]]);
  g.fillRect(-58, -30, 9, 8.4);
  g.fillStyle = "#1a1e22";
  g.fillRect(-63, -34.6, 21, 2);
  g.fillStyle = "#dfe9f5";
  g.beginPath();
  g.ellipse(-52.5, -34.6, 10, 2.6, 0, Math.PI, 0);
  g.fill();

  // Kessel mit Messingringen, Dom und Schornstein
  g.fillStyle = gradient(g, [0, -25.5, 0, -10], [[0, "#10201b"], [0.22, "#7d9a8e"], [0.42, "#2d4a41"], [1, "#070c0a"]]);
  g.fillRect(-45, -25.5, 38, 15.5);
  g.fillStyle = gradient(g, [0, -25.5, 0, -10], [[0, "#0a0c0e"], [0.22, "#6a737c"], [0.45, "#22262b"], [1, "#050607"]]);
  g.fillRect(-12, -26, 9, 16.5);
  g.fillStyle = gradient(g, [0, -25.5, 0, -10], [[0, "#6e5320"], [0.22, "#ffeaa8"], [0.5, "#b88a36"], [1, "#3b2a0b"]]);
  for (const ring of [-38, -29, -20]) g.fillRect(ring, -25.5, 1, 15.5);
  g.beginPath();
  g.ellipse(-29, -25.4, 3.6, 4.6, 0, Math.PI, 0);
  g.fill();
  polygon(g, [[-11, -26], [-12.6, -34], [-4.8, -34], [-6, -26]], gradient(g, [-13, 0, -4, 0], [[0, "#0a0b0d"], [0.35, "#59616a"], [1, "#08090b"]]));
  g.fillStyle = "#b88a36";
  g.fillRect(-13.2, -35, 9, 1.5);

  // Fahrwerk
  for (const wheel of [-41, -30.5, -20]) drawWheel(g, wheel, 5, rotation, 8);
  for (const wheel of [-11, -5]) drawWheel(g, wheel, 2.8, rotation * 2, 5);
  g.strokeStyle = "#b9c2cc";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-41 + Math.cos(rotation) * 2.8, -5 + Math.sin(rotation) * 2.8);
  g.lineTo(-20 + Math.cos(rotation) * 2.8, -5 + Math.sin(rotation) * 2.8);
  g.stroke();
  polygon(g, [[-3, -9], [2.5, -1], [-4, -1]], "#7c2522");
  // Laterne
  g.fillStyle = "#fff4d0";
  g.beginPath();
  g.arc(-1.6, -20.5, 1.9, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = "lighter";
  drawGlow(g, -1, -20.5, 15, "255, 220, 150", 0.8);
  g.restore();
}

/* ---------- Geschenke ---------- */

function giftSvg(index, [paper, dark, ribbon]) {
  return `
    <svg viewBox="0 -8 62 70" aria-hidden="true">
      <defs>
        <linearGradient id="gift-front-${index}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${paper}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
        <linearGradient id="gift-ribbon-${index}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop offset=".35" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
        <radialGradient id="gift-light-${index}"><stop offset="0" stop-color="#fff3cf"/><stop offset=".4" stop-color="#ffc96b" stop-opacity=".7"/><stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/></radialGradient>
      </defs>
      <path d="M4 26h36v34H4z" fill="url(#gift-front-${index})"/>
      <path d="M40 26l16-6v34l-16 6z" fill="${dark}"/>
      <path d="M40 26l16-6v34l-16 6z" fill="#000" opacity=".28"/>
      <path d="M4 26l16-6h36l-16 6z" fill="#140d08"/>
      <path d="M19 26h6v34h-6z" fill="${ribbon}"/><path d="M19 26h6v34h-6z" fill="url(#gift-ribbon-${index})"/>
      <path d="M46.2 23.7l4-1.5v34l-4 1.5z" fill="${ribbon}"/><path d="M46.2 23.7l4-1.5v34l-4 1.5z" fill="#000" opacity=".4"/>
      <ellipse class="gift-light" cx="30" cy="20" rx="30" ry="24" fill="url(#gift-light-${index})"/>
      <g class="gift-lid">
        <path d="M2 18l17-7h40l-17 7z" fill="${paper}"/><path d="M2 18l17-7h40l-17 7z" fill="#fff" opacity=".14"/>
        <path d="M2 18h40v9H2z" fill="url(#gift-front-${index})"/>
        <path d="M42 18l17-7v9l-17 7z" fill="${dark}"/><path d="M42 18l17-7v9l-17 7z" fill="#000" opacity=".2"/>
        <path d="M2 27h40l17-7" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
        <path d="M19 18h6v9h-6z" fill="${ribbon}"/><path d="M19 18h6v9h-6z" fill="url(#gift-ribbon-${index})"/>
        <path d="M19 18l17-7h6l-17 7zM8.6 15.3l4-1.6h40l-4 1.6z" fill="${ribbon}"/>
        <path d="M48.6 15.3l4-1.6v9l-4 1.6z" fill="${ribbon}"/>
        <g fill="${ribbon}" stroke="#000" stroke-opacity=".3" stroke-width=".4">
          <path d="M30 14C22 15 13 22 11 20c2-3 10-8 19-8z"/><path d="M31 14c7 2 14 8 18 7-1-4-9-9-18-9z"/>
          <path d="M30 13C20 14 12 9 14 3c2-5 13 1 16 9z"/><path d="M31 13c10 1 18-4 16-10-2-5-13 1-16 9z"/>
        </g>
        <path d="M30 13C20 14 12 9 14 3c2-5 13 1 16 9zM31 13c10 1 18-4 16-10-2-5-13 1-16 9z" fill="url(#gift-ribbon-${index})"/>
        <path d="M29 12C23 11 17 8 17.500 5c2-2 8 2 11.500 7zM32 12c6-1 12-4 11.500-7-2-2-8 2-11.500 7z" fill="#000" opacity=".28"/>
        <ellipse cx="30.500" cy="12.600" rx="3.200" ry="2.700" fill="${ribbon}"/><ellipse cx="30.500" cy="12.600" rx="3.200" ry="2.700" fill="url(#gift-ribbon-${index})"/>
      </g>
    </svg>`;
}

// Lage neben dem Baum: [seitlich, nach vorn, Größe], gemessen in Pixeln bei voller Höhe
const GIFT_SPOTS = [
  [-92, 8, 50],
  [-44, 20, 42],
  [12, 23, 46],
  [58, 10, 54],
];

function createGifts(scene) {
  const note = document.createElement("p");
  note.className = "gift-note";
  note.setAttribute("role", "status");
  note.hidden = true;
  const opened = new Set();

  const buttons = gifts.map(({ text, colors }, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gift";
    button.setAttribute("aria-label", `Geschenk ${index + 1} auspacken`);
    button.innerHTML = giftSvg(index, colors);
    button.addEventListener("click", () => {
      opened.add(index);
      button.classList.add("is-open");
      const isLast = opened.size === gifts.length && !note.dataset.finished;
      if (isLast) note.dataset.finished = "true";
      note.replaceChildren(text, ...(isLast ? [Object.assign(document.createElement("b"), { textContent: allGiftsOpened })] : []));
      // Kurz ausblenden, damit die Karte bei jedem Geschenk neu erscheint.
      note.hidden = true;
      requestAnimationFrame(() => (note.hidden = false));
    });
    return button;
  });
  scene.append(...buttons, note);

  return {
    place(tree, scale) {
      buttons.forEach((button, index) => {
        const [dx, dy, size] = GIFT_SPOTS[index % GIFT_SPOTS.length];
        button.style.width = `${Math.max(34, size * scale).toFixed(0)}px`;
        button.style.left = `${(tree.x + dx * scale).toFixed(0)}px`;
        button.style.top = `${(tree.y + dy * scale).toFixed(0)}px`;
      });
    },
  };
}
