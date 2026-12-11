import { select, selectAll, prefersReducedMotion } from "../utils/dom.js";

const COUNTER_DURATION_MS = 1400;
const ACTIVE_SECTION_LINE = 0.4;
// Entspricht dem früheren Faktor 0,08 pro Bild bei 60 Hz.
const GLOW_FOLLOW_RATE = 5;

function animateCounter(element) {
  const target = Number(element.dataset.countTo);
  const prefix = element.dataset.countPrefix || "";
  const suffix = element.dataset.countSuffix || "";
  const format = (value) => prefix + value.toLocaleString("de-DE") + suffix;

  if (prefersReducedMotion) {
    element.textContent = format(target);
    return;
  }

  const startTime = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - startTime) / COUNTER_DURATION_MS);
    const eased = 1 - (1 - progress) ** 3;
    element.textContent = format(Math.round(target * eased));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function initRevealAnimations() {
  const elements = selectAll(".reveal");

  if (!("IntersectionObserver" in window)) {
    elements.forEach((element) => element.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        const counter = select(".counter", entry.target);
        if (counter) animateCounter(counter);
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
  );
  elements.forEach((element) => observer.observe(element));
}

function isAboveActiveLine(element) {
  return element.getBoundingClientRect().top < innerHeight * ACTIVE_SECTION_LINE;
}

export function initScrollTracking() {
  const progressBar = select("#scroll-progress");
  const navLinks = selectAll(".nav-links a");
  const sections = navLinks.map((link) => select(link.getAttribute("href")));
  const toolbox = select("#tools");
  const contact = select("#kontakt");

  let activeLink = -2;
  const update = () => {
    // Erst alles lesen, dann schreiben – sonst muss der Browser mitten im Scrollen neu layouten.
    const scrollable = document.documentElement.scrollHeight - innerHeight;
    let activeIndex = -1;
    sections.forEach((section, index) => {
      if (section && isAboveActiveLine(section)) activeIndex = index;
    });
    if (isAboveActiveLine(toolbox) && !isAboveActiveLine(contact)) activeIndex = -1;

    progressBar.style.transform = `scaleX(${scrollable > 0 ? scrollY / scrollable : 0})`;
    if (activeIndex === activeLink) return;
    activeLink = activeIndex;
    navLinks.forEach((link, index) => link.classList.toggle("is-active", index === activeIndex));
  };

  addEventListener("scroll", update, { passive: true });
  update();
}

export function initCursorGlow() {
  const glow = select("#cursor-glow");
  const hasFinePointer = matchMedia("(pointer:fine)").matches;

  if (prefersReducedMotion || !hasFinePointer) {
    glow.style.transform = `translate(${innerWidth * 0.7}px,${innerHeight * 0.25}px)`;
    return;
  }

  let targetX = innerWidth * 0.7;
  let targetY = innerHeight * 0.3;
  let x = targetX;
  let y = targetY;
  let frameId = 0;
  let lastTime = 0;

  // Zeitbasiert statt pro Bild: bei 60, 144 oder 240 Hz folgt das Leuchten gleich schnell.
  // Hat es den Zeiger erreicht, pausiert die Schleife, bis sich die Maus wieder bewegt.
  const follow = (now) => {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    const ease = 1 - Math.exp(-GLOW_FOLLOW_RATE * dt);
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    glow.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    frameId = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.3 ? requestAnimationFrame(follow) : 0;
  };

  addEventListener(
    "pointermove",
    (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (frameId) return;
      lastTime = performance.now();
      frameId = requestAnimationFrame(follow);
    },
    { passive: true },
  );
  glow.style.transform = `translate3d(${x}px,${y}px,0)`;
}
