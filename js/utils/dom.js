export const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function select(selector, scope = document) {
  return scope.querySelector(selector);
}

export function selectAll(selector, scope = document) {
  return [...scope.querySelectorAll(selector)];
}

export function escapeHtml(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function scrollToSection(selector) {
  const section = select(selector);
  if (section) {
    section.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
  }
}

export function restartAnimation(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

export function onFirstVisible(element, callback, options = {}) {
  if (!("IntersectionObserver" in window)) {
    callback();
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      callback();
      observer.disconnect();
    }
  }, options);
  observer.observe(element);
}
