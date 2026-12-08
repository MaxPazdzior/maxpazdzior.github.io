import { select } from "./dom.js";

const TOAST_DURATION_MS = 2000;

const toast = select("#toast");
let hideTimer;

export function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => toast.classList.remove("is-visible"), TOAST_DURATION_MS);
}

export async function copyToClipboard(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMessage);
  } catch {
    showToast("Kopieren ging nicht, bitte von Hand markieren");
  }
}
