import { select, selectAll, prefersReducedMotion } from "../utils/dom.js";

const COUNTER_DURATION_MS = 1400;
const ACTIVE_SECTION_LINE = 0.4;
const GLOW_FOLLOW_SPEED = 0.08;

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

  const update = () => {
    const scrollable = document.documentElement.scrollHeight - innerHeight;
    progressBar.style.transform = `scaleX(${scrollable > 0 ? scrollY / scrollable : 0})`;

    let activeIndex = -1;
    sections.forEach((section, index) => {
      if (section && isAboveActiveLine(section)) activeIndex = index;
    });
    if (isAboveActiveLine(toolbox) && !isAboveActiveLine(contact)) activeIndex = -1;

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

  addEventListener("pointermove", (event) => {
    targetX = event.clientX;
    targetY = event.clientY;
  }, { passive: true });

  const follow = () => {
    x += (targetX - x) * GLOW_FOLLOW_SPEED;
    y += (targetY - y) * GLOW_FOLLOW_SPEED;
    glow.style.transform = `translate(${x}px,${y}px)`;
    requestAnimationFrame(follow);
  };
  follow();
}
