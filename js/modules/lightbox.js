import { galleries } from "../data/galleries.js";
import { select, selectAll } from "../utils/dom.js";

const SWIPE_THRESHOLD_PX = 50;

const lightbox = select("#lightbox");
const image = select("#lightbox-image");
const caption = select("#lightbox-caption");
const counter = select("#lightbox-counter");
const closeButton = select("#lightbox-close");

let currentGallery = null;
let currentIndex = 0;
let focusBeforeOpen = null;
let touchStartX = null;

function preload(src, onDone) {
  const preloader = new Image();
  if (onDone) preloader.onload = preloader.onerror = onDone;
  preloader.src = src;
}

function showImage(index) {
  currentIndex = (index + currentGallery.length) % currentGallery.length;
  const { src, caption: text } = currentGallery[currentIndex];

  image.classList.add("is-loading");
  preload(src, () => {
    image.src = src;
    image.alt = text;
    requestAnimationFrame(() => image.classList.remove("is-loading"));
  });

  caption.textContent = text;
  counter.textContent = `${currentIndex + 1} / ${currentGallery.length}`;

  const nextImage = currentGallery[(currentIndex + 1) % currentGallery.length];
  if (nextImage) preload(nextImage.src);
}

export function isLightboxOpen() {
  return lightbox.classList.contains("is-open");
}

export function openGallery(name, startIndex = 0) {
  currentGallery = galleries[name];
  if (!currentGallery) return;

  focusBeforeOpen = document.activeElement;
  lightbox.classList.add("is-open");
  document.body.style.overflow = "hidden";
  showImage(startIndex);
  closeButton.focus({ preventScroll: true });
}

function closeLightbox() {
  lightbox.classList.remove("is-open");
  document.body.style.overflow = "";
  if (focusBeforeOpen && focusBeforeOpen.focus) focusBeforeOpen.focus({ preventScroll: true });
}

function handleKeydown(event) {
  if (!isLightboxOpen()) return;
  if (event.key === "Escape") closeLightbox();
  else if (event.key === "ArrowRight") showImage(currentIndex + 1);
  else if (event.key === "ArrowLeft") showImage(currentIndex - 1);
}

export function initLightbox() {
  selectAll(".screenshot").forEach((button) => {
    button.addEventListener("click", () => openGallery(button.dataset.gallery, Number(button.dataset.galleryIndex || 0)));
  });

  closeButton.addEventListener("click", closeLightbox);
  select("#lightbox-previous").addEventListener("click", () => showImage(currentIndex - 1));
  select("#lightbox-next").addEventListener("click", () => showImage(currentIndex + 1));

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox || event.target.tagName === "FIGURE") closeLightbox();
  });

  lightbox.addEventListener("touchstart", (event) => {
    touchStartX = event.touches[0].clientX;
  }, { passive: true });
  lightbox.addEventListener("touchend", (event) => {
    if (touchStartX === null) return;
    const distance = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(distance) > SWIPE_THRESHOLD_PX) showImage(currentIndex + (distance < 0 ? 1 : -1));
    touchStartX = null;
  });

  addEventListener("keydown", handleKeydown);
}
