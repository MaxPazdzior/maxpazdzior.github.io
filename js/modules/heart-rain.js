import { prefersReducedMotion } from "../utils/dom.js";

// Herzregen über die ganze Seite – am Jahrestag statt Schnee.
const SPRITE_SIZE = 64;
const HEART_COLORS = [
  ["#ffb3d1", "#ff4f8b"],
  ["#ff9cc4", "#e0306f"],
  ["#ffc2d6", "#ff6fa5"],
  ["#ff8a8a", "#e0303c"],
  ["#e3b8ff", "#b65cff"],
];
const MAX_HEARTS = 140;

const random = (min, max) => min + Math.random() * (max - min);

function createHeartSprite([light, dark]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SPRITE_SIZE;
  const g = canvas.getContext("2d");
  const size = SPRITE_SIZE * 0.8;
  g.translate(SPRITE_SIZE / 2, SPRITE_SIZE * 0.12);

  g.beginPath();
  g.moveTo(0, size * 0.3);
  g.bezierCurveTo(0, 0, -size * 0.5, 0, -size * 0.5, size * 0.3);
  g.bezierCurveTo(-size * 0.5, size * 0.6, 0, size * 0.75, 0, size);
  g.bezierCurveTo(0, size * 0.75, size * 0.5, size * 0.6, size * 0.5, size * 0.3);
  g.bezierCurveTo(size * 0.5, 0, 0, 0, 0, size * 0.3);
  g.closePath();

  const gradient = g.createRadialGradient(-size * 0.18, size * 0.22, size * 0.05, 0, size * 0.45, size * 0.7);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  g.shadowColor = dark;
  g.shadowBlur = 6;
  g.fillStyle = gradient;
  g.fill();

  // Kleiner Glanzpunkt
  g.shadowBlur = 0;
  g.fillStyle = "rgba(255, 255, 255, 0.55)";
  g.beginPath();
  g.ellipse(-size * 0.25, size * 0.25, size * 0.07, size * 0.11, -0.5, 0, Math.PI * 2);
  g.fill();
  return canvas;
}

export function initHeartRain() {
  if (prefersReducedMotion) return;

  const canvas = document.createElement("canvas");
  canvas.className = "heart-rain";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const sprites = HEART_COLORS.map(createHeartSprite);

  const hearts = [];
  let width = 0;
  let height = 0;
  let dpr = 1;

  function createHeart(spreadOverScreen) {
    const depth = Math.random();
    return {
      x: random(-20, width + 20),
      y: spreadOverScreen ? random(-40, height) : random(-80, -30),
      size: 10 + depth * 20,
      speed: 30 + depth * 50,
      sway: random(10, 30),
      swaySpeed: random(0.5, 1.3),
      phase: random(0, Math.PI * 2),
      tilt: random(0.15, 0.4),
      alpha: 0.45 + depth * 0.5,
      sprite: sprites[Math.floor(Math.random() * sprites.length)],
    };
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const target = Math.round(Math.min(MAX_HEARTS, Math.max(40, (width * height) / 9000)));
    while (hearts.length < target) hearts.push(createHeart(true));
    hearts.length = target;
    // Kleine Herzen zuerst, damit die großen (nahen) davor fallen.
    hearts.sort((a, b) => a.size - b.size);
  }

  let lastTime = performance.now();
  function frame(now) {
    // Zeitbasiert, damit es bei 60 und 144 Hz gleich schnell fällt.
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const time = now / 1000;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let n = 0; n < hearts.length; n++) {
      const heart = hearts[n];
      heart.y += heart.speed * dt;
      heart.x += Math.sin(time * heart.swaySpeed + heart.phase) * heart.sway * dt;
      if (heart.y > height + 40) {
        hearts[n] = createHeart(false);
        continue;
      }
      const angle = Math.sin(time * heart.swaySpeed * 1.3 + heart.phase) * heart.tilt;
      const cos = Math.cos(angle) * dpr;
      const sin = Math.sin(angle) * dpr;
      ctx.globalAlpha = heart.alpha;
      ctx.setTransform(cos, sin, -sin, cos, heart.x * dpr, heart.y * dpr);
      ctx.drawImage(heart.sprite, -heart.size / 2, -heart.size / 2, heart.size, heart.size);
    }
    requestAnimationFrame(frame);
  }

  resize();
  addEventListener("resize", resize, { passive: true });
  requestAnimationFrame(frame);
}
