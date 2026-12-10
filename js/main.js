import { initAbout } from "./modules/about.js";
import { initTimeline } from "./modules/umschulung.js";
import { initLekTracker } from "./modules/lek-tracker.js";
import { initProjects } from "./modules/projects.js";
import { initSnippetViewer } from "./modules/snippet-viewer.js";
import { initLightbox } from "./modules/lightbox.js";
import { initContact } from "./modules/contact.js";
import { initTerminal, runTerminalIntro } from "./modules/terminal.js";
import { startHeroEditor } from "./modules/hero-editor.js";
import { initCommandPalette } from "./modules/command-palette.js";
import { initRevealAnimations, initScrollTracking, initCursorGlow } from "./modules/effects.js";
import { isWinterSeason, initWinterTheme } from "./modules/winter.js";

document.documentElement.classList.add("js");

initTerminal();
startHeroEditor(runTerminalIntro);
initAbout();
initTimeline();
initLekTracker();
initProjects();
initSnippetViewer();
initLightbox();
initContact();
initCommandPalette();
initRevealAnimations();
initScrollTracking();
initCursorGlow();
if (isWinterSeason()) initWinterTheme();
