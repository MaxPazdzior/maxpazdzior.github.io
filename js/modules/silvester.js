import { prefersReducedMotion } from "../utils/dom.js";

// Silvester (31.12.) und Neujahr (1.1.): Feuerwerk, Countdown bis Mitternacht und Finale.
// Zum Testen: ?silvester=an, ?silvester=countdown (Mitternacht in 15 Sekunden) oder ?silvester=aus
const PREVIEW_COUNTDOWN_MS = 15_000;
const OVERLAY_SECONDS = 10;
const FINALE_MS = 9000;
const BADGE_HIDDEN_KEY = "dropzz-newyear-badge-hidden";
const GRAVITY = 110;
const MAX_SPARKS = 1800;
const COLORS = ["#2fc3e8", "#c8327a", "#e8403a", "#f7a51f", "#ffd27a", "#7cbcff", "#d4a8ff", "#6fcf97", "#ff7ad9"];
const GOLD = "#ffcf6b";
// Klicks auf diese Elemente zünden keine Rakete.
const SOLID_SELECTOR = [
  "a", "button", "input", "textarea", "label",
  ".site-nav", ".editor", ".metric", ".project-card", ".contact-card", ".toolbox",
  ".lek", ".stat", ".facts", ".hobby", ".goal", ".game-feature", ".timeline", ".newyear-badge",
].join(",");

const random = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const pad = (value) => String(value).padStart(2, "0");

export function getNewYearMode(date = new Date()) {
  const override = new URLSearchParams(location.search).get("silvester");
  if (override === "aus" || override === "0") return null;
  if (override === "countdown") return "countdown";
  if (override === "an" || override === "1") return date.getMonth() === 0 ? "neujahr" : "silvester";
  if (date.getMonth() === 11 && date.getDate() === 31) return "silvester";
  if (date.getMonth() === 0 && date.getDate() === 1) return "neujahr";
  return null;
}

/* ---------- Feuerwerk ---------- */

function createFireworks() {
  const canvas = document.createElement("canvas");
  canvas.className = "fireworks-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");

  const rockets = [];
  const sparks = [];
  let width = 0;
  let height = 0;
  let frameId = 0;
  let lastFrame = 0;
  let idleTime = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function addSpark(x, y, angle, speed, color, life, drag = 0.975, size = 2) {
    if (sparks.length >= MAX_SPARKS) return;
    sparks.push({ x, y, px: x, py: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color, life, maxLife: life, drag, size });
  }

  function explode(x, y) {
    const type = pick(["peony", "peony", "ring", "willow", "double"]);
    const color = pick(COLORS);
    const count = Math.round(random(70, 110));

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + random(-0.05, 0.05);
      if (type === "ring") {
        addSpark(x, y, angle, random(200, 215), color, random(1.1, 1.4));
      } else if (type === "willow") {
        addSpark(x, y, angle, random(40, 190), GOLD, random(2.2, 3), 0.96, 1.6);
      } else if (type === "double") {
        addSpark(x, y, angle, random(40, 120), pick(COLORS), random(1, 1.4));
        addSpark(x, y, angle, random(150, 250), color, random(1.2, 1.7));
      } else {
        addSpark(x, y, angle, 240 * Math.sqrt(Math.random()), color, random(1.1, 1.7));
      }
    }
    sparks.push({ flash: true, x, y, life: 0.25, maxLife: 0.25, color });
  }

  function launch(targetX = random(width * 0.15, width * 0.85), targetY = random(height * 0.12, height * 0.45)) {
    const startX = Math.max(20, Math.min(width - 20, targetX + random(-80, 80)));
    rockets.push({ startX, x: startX, y: height + 10, targetX, targetY, progress: 0, duration: random(0.9, 1.3) });
    start();
  }

  function update(dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const rocket = rockets[i];
      rocket.progress = Math.min(1, rocket.progress + dt / rocket.duration);
      const eased = 1 - (1 - rocket.progress) ** 2;
      rocket.px = rocket.x;
      rocket.py = rocket.y;
      rocket.x = rocket.startX + (rocket.targetX - rocket.startX) * eased;
      rocket.y = height + 10 + (rocket.targetY - height - 10) * eased;
      if (Math.random() < 0.6) addSpark(rocket.x, rocket.y, random(1.2, 1.9), random(10, 40), GOLD, random(0.3, 0.6), 0.9, 1.2);
      if (rocket.progress >= 1) {
        rockets.splice(i, 1);
        explode(rocket.x, rocket.y);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const spark = sparks[i];
      spark.life -= dt;
      if (spark.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      if (spark.flash) continue;
      const drag = spark.drag ** (dt * 60);
      spark.px = spark.x;
      spark.py = spark.y;
      spark.vx *= drag;
      spark.vy = spark.vy * drag + GRAVITY * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
    }
  }

  function draw(dt) {
    // Statt alles zu löschen nur ausblenden, so entstehen die Schweife.
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = `rgba(0,0,0,${1 - 0.8 ** (dt * 60)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (const rocket of rockets) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(rocket.px ?? rocket.x, rocket.py ?? rocket.y);
      ctx.lineTo(rocket.x, rocket.y);
      ctx.stroke();
    }

    for (const spark of sparks) {
      const alpha = spark.life / spark.maxLife;
      if (spark.flash) {
        const glow = ctx.createRadialGradient(spark.x, spark.y, 0, spark.x, spark.y, 90);
        glow.addColorStop(0, spark.color);
        glow.addColorStop(1, "transparent");
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillStyle = glow;
        ctx.fillRect(spark.x - 90, spark.y - 90, 180, 180);
        continue;
      }
      ctx.globalAlpha = Math.min(1, alpha * 1.4) * (alpha < 0.3 && Math.random() < 0.3 ? 0.3 : 1);
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = spark.size;
      ctx.beginPath();
      ctx.moveTo(spark.px, spark.py);
      ctx.lineTo(spark.x, spark.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    update(dt);
    draw(dt);

    // Nach dem letzten Funken noch kurz weiterlaufen, damit die Schweife verblassen.
    // In Sekunden statt Bildern, damit es bei 144 Hz nicht abgeschnitten wirkt.
    idleTime = rockets.length || sparks.length ? 0 : idleTime + dt;
    if (idleTime > 0.7) {
      ctx.clearRect(0, 0, width, height);
      frameId = 0;
      return;
    }
    frameId = requestAnimationFrame(frame);
  }

  function start() {
    if (frameId) return;
    idleTime = 0;
    lastFrame = performance.now();
    frameId = requestAnimationFrame(frame);
  }

  resize();
  addEventListener("resize", resize);

  return {
    canvas,
    launch,
    volley(amount) {
      for (let i = 0; i < amount; i++) setTimeout(() => launch(), i * random(120, 260));
    },
  };
}

/* ---------- Badge, Countdown und Finale ---------- */

function createBadge(onClick) {
  const badge = document.createElement("div");
  badge.className = "newyear-badge";
  badge.innerHTML = `
    <button class="newyear-badge-main" type="button"><i class="fa-solid fa-champagne-glasses"></i><span></span></button>
    <button class="newyear-badge-close" type="button" aria-label="Ausblenden"><i class="fa-solid fa-xmark"></i></button>`;
  const text = badge.querySelector("span");
  badge.querySelector(".newyear-badge-main").addEventListener("click", onClick);
  badge.querySelector(".newyear-badge-close").addEventListener("click", () => {
    badge.remove();
    try {
      sessionStorage.setItem(BADGE_HIDDEN_KEY, "1");
    } catch {
      // Ohne sessionStorage taucht das Badge beim nächsten Laden eben wieder auf.
    }
  });

  let isHidden = false;
  try {
    isHidden = sessionStorage.getItem(BADGE_HIDDEN_KEY) === "1";
  } catch {
    // ignorieren
  }
  if (!isHidden) document.body.appendChild(badge);
  return (message) => (text.textContent = message);
}

function formatRemaining(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}

function showOverlay(text, className = "") {
  let overlay = document.querySelector(".newyear-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "newyear-overlay";
    overlay.setAttribute("aria-live", "polite");
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `<span class="${className}">${text}</span>`;
  return overlay;
}

export function initNewYear(mode) {
  const now = new Date();
  const year = mode === "neujahr" ? now.getFullYear() : now.getFullYear() + 1;
  const midnight = mode === "countdown" ? Date.now() + PREVIEW_COUNTDOWN_MS : new Date(now.getFullYear() + 1, 0, 1).getTime();
  const fireworks = prefersReducedMotion ? null : createFireworks();
  let isNewYear = mode === "neujahr";

  document.documentElement.classList.add("new-year");
  const setBadgeText = createBadge(() => fireworks?.volley(5));

  if (fireworks) {
    document.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest(SOLID_SELECTOR)) return;
      if (getSelection().toString()) return;
      fireworks.launch(event.clientX, event.clientY);
    });

    const scheduleAmbient = () => {
      const delay = isNewYear ? random(5000, 11000) : random(2500, 7000);
      setTimeout(() => {
        if (!document.hidden) {
          fireworks.launch();
          if (Math.random() < 0.3) setTimeout(() => fireworks.launch(), random(150, 400));
        }
        scheduleAmbient();
      }, delay);
    };
    scheduleAmbient();
  }

  const celebrate = () => {
    isNewYear = true;
    setBadgeText(`Frohes neues Jahr ${year}!`);
    const overlay = showOverlay(String(year), "is-year");
    setTimeout(() => overlay.classList.add("is-leaving"), 4000);
    setTimeout(() => overlay.remove(), 5000);

    if (!fireworks || document.hidden) return;
    fireworks.canvas.classList.add("is-front");
    const finaleEnd = Date.now() + FINALE_MS;
    const burst = () => {
      if (Date.now() > finaleEnd) {
        setTimeout(() => fireworks.canvas.classList.remove("is-front"), 3500);
        return;
      }
      fireworks.launch();
      setTimeout(burst, random(120, 320));
    };
    burst();
  };

  if (isNewYear) {
    setBadgeText(`Frohes neues Jahr ${year}!`);
    return;
  }

  const tick = () => {
    const remaining = midnight - Date.now();
    if (remaining <= 0) {
      celebrate();
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    setBadgeText(`noch ${formatRemaining(remaining)} bis ${year}`);
    if (seconds <= OVERLAY_SECONDS) showOverlay(String(seconds), "is-count");
    setTimeout(tick, Math.min(1000, remaining % 1000 || 1000) + 10);
  };
  tick();
}
