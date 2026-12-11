import { profile, accounts } from "../data/profile.js";
import { select, escapeHtml, wait, scrollToSection, prefersReducedMotion } from "../utils/dom.js";
import { formatDate } from "../utils/dates.js";
import { trainingProgress } from "./umschulung.js";
import { formatLekReport } from "./lek-tracker.js";
import { startSnake } from "./snake.js";
import { describePresence } from "./presence.js";
import { describeServer } from "./discord-server.js";

const PROMPT = '<span class="prompt-arrow">➜</span> <span class="prompt-path">~</span> ';
const INTRO_COMMANDS = ["whoami", "projekte"];
const HELP_COMMANDS = ["whoami", "projekte", "skills", "hobbys", "umschulung", "lek", "ziel", "r6", "musik", "discord", "code", "snake", "clear"];
const SCROLL_DELAY_MS = 500;

const terminal = select("#terminal");
const output = select("#terminal-output");
const inputLine = select("#terminal-input-line");
const input = select("#terminal-input");

const highlight = (text) => `<span class="terminal-highlight">${text}</span>`;

function scrollLater(selector) {
  setTimeout(() => scrollToSection(selector), SCROLL_DELAY_MS);
}

const commands = {
  help: () => `Befehle: ${HELP_COMMANDS.map(highlight).join(", ")}`,
  whoami: () => `${profile.name.toLowerCase()}, ${profile.age}, ${profile.city.toLowerCase()}  ${highlight(`(aka ${profile.alias})`)}`,
  projekte: () => {
    const [first, second, third, ...rest] = profile.projects;
    return `${first}   ${second}   ${third}\n${rest.join("   ")}`;
  },
  skills: () => profile.skills.join(" · "),
  hobbys: () => profile.allHobbies,
  r6: () => {
    const { platforms, highestRank, mains } = profile.rainbowSix;
    return `Rainbow Six Siege auf ${highlight(platforms)}.\nHöchster Rang: ${highlight(highestRank)} (Konsole) · Mains: ${mains}\nDabei seit der Beta.`;
  },
  siege: () => commands.r6(),
  musik: () =>
    `${profile.music.favoriteGenre}, ganz vorne ${highlight(profile.music.favoriteArtist)}. Sonst fast alles.\nSpotify: ${highlight(accounts.spotify)}`,
  ziel: () => `Nach der Umschulung: ${highlight(profile.goalLong)}.`,
  ibb: () => `Institut für berufliche Bildung. Gerade dran:\n${profile.currentClasses}`,
  discord: () => {
    const presence = describePresence();
    const status = presence ? `\nGerade: ${highlight(escapeHtml(presence))}` : "";
    const server = describeServer();
    const serverLine = server ? highlight(escapeHtml(server)) : "Gaming, Programmieren und Changelogs";
    return `Name: ${highlight(accounts.discord)}${status}\nServer: ${serverLine}\n${accounts.discordInvite}`;
  },
  steam: () => `steamcommunity.com/id/${highlight(accounts.steam)}`,
  twitch: () => `twitch.tv/${highlight(accounts.twitch)}`,
  github: () => `github.com/${highlight(accounts.github)}`,
  linkedin: () => `linkedin.com/in/${highlight(accounts.linkedin)}`,
  umschulung: () => {
    const { startDate, endDate, percent, daysUntilExam } = trainingProgress;
    return `Fachinformatiker · Anwendungsentwicklung · IBB\n${formatDate(startDate)} bis ${formatDate(endDate)} · ${highlight(`${percent} % geschafft`)}\nNoch ${daysUntilExam} Tage bis zur ersten IHK-Prüfung.`;
  },
  lek: () => formatLekReport(highlight),
  noten: () => commands.lek(),
  kontakt: () => {
    scrollLater("#kontakt");
    return `Discord: ${highlight(accounts.discord)}  · springe zu Kontakt …`;
  },
  code: () => {
    scrollLater("#code");
    return "öffne Code-Schnipsel …";
  },
  ls: () => "about.txt   projekte/   code/   kontakt.txt",
  "cat about.txt": () => "Hi, ich bin Max. Ich baue Bots, Tools und Apps.",
  date: () => new Date().toLocaleString("de-DE"),
  exit: () => "Hier gibt es keinen Ausgang. Scroll einfach weiter.",
  pwd: () => "/home/dropzz",
};

function print(html, className = "terminal-output") {
  const line = document.createElement("div");
  line.className = className;
  line.innerHTML = html;
  output.appendChild(line);
  terminal.scrollTop = terminal.scrollHeight;
  return line;
}

function respond(command) {
  const lowerCase = command.toLowerCase();
  if (lowerCase === "snake") {
    launchSnake();
    return;
  }
  if (lowerCase === "clear") {
    output.innerHTML = "";
    return;
  }
  if (lowerCase.startsWith("sudo")) {
    print("Netter Versuch. Root-Rechte hat hier nur Max.");
    return;
  }
  if (lowerCase.startsWith("echo ")) {
    print(escapeHtml(command.slice(5)));
    return;
  }
  if (lowerCase.startsWith("rm ")) {
    print("Lieber nicht. Hier wird nichts gelöscht.");
    return;
  }

  const handler = commands[lowerCase];
  print(handler ? handler() : `Befehl nicht gefunden: ${escapeHtml(command)}. Tippe ${highlight("help")}.`);
}

function launchSnake() {
  const host = print("");
  inputLine.classList.remove("is-visible");
  input.blur();
  startSnake(host, terminal, ({ score, highscore, isNewRecord, hasWon }) => {
    const verdict = hasWon ? "Durchgespielt!" : "Game over.";
    const record = isNewRecord ? highlight(`Neuer Rekord: ${score}!`) : `Rekord: ${highscore}`;
    print(`${verdict} Punkte: ${highlight(score)} · ${record}\nNochmal? Tippe ${highlight("snake")}.`);
    inputLine.classList.add("is-visible");
    terminal.scrollTop = terminal.scrollHeight;
    if (matchMedia("(pointer: fine)").matches) focusTerminal();
  });
  terminal.scrollTop = terminal.scrollHeight;
}

const history = [];
let historyIndex = 0;

function run(rawInput) {
  const command = rawInput.trim();
  print(PROMPT + escapeHtml(command), "terminal-line");
  if (!command) return;

  history.push(command);
  historyIndex = history.length;
  respond(command);
}

function handleKeydown(event) {
  if (event.key === "Enter") {
    run(input.value);
    input.value = "";
  } else if (event.key === "ArrowUp" && history.length) {
    historyIndex = Math.max(0, historyIndex - 1);
    input.value = history[historyIndex];
    event.preventDefault();
  } else if (event.key === "ArrowDown" && history.length) {
    historyIndex = Math.min(history.length, historyIndex + 1);
    input.value = history[historyIndex] || "";
  }
}

async function typeCommand(command) {
  const line = print("", "terminal-line");
  for (let length = 0; length <= command.length; length++) {
    line.innerHTML = `${PROMPT}${escapeHtml(command.slice(0, length))}<span class="typing-cursor"></span>`;
    if (!prefersReducedMotion) await wait(45 + Math.random() * 55);
  }
  line.innerHTML = PROMPT + escapeHtml(command);
}

export async function runTerminalIntro() {
  for (const command of INTRO_COMMANDS) {
    await typeCommand(command);
    print(commands[command]());
    if (!prefersReducedMotion) await wait(380);
  }
  print(`Jetzt du: tippe ${highlight("help")} und drück Enter.`);
  inputLine.classList.add("is-visible");
  terminal.scrollTop = terminal.scrollHeight;
}

export async function runTerminalCommand(command) {
  if (!inputLine.classList.contains("is-visible")) return;
  await typeCommand(command);
  history.push(command);
  historyIndex = history.length;
  respond(command);
}

export function focusTerminal() {
  input.focus({ preventScroll: true });
}

export function initTerminal() {
  input.addEventListener("keydown", handleKeydown);
  terminal.addEventListener("click", () => {
    const inputVisible = inputLine.classList.contains("is-visible");
    if (inputVisible && !getSelection().toString()) focusTerminal();
  });
}
