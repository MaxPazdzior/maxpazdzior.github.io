// Snake im Terminal: Start mit dem Befehl `snake`, Steuerung per Pfeiltasten, WASD oder Wischen.
const CELL_PITCH_PX = 16;
const START_INTERVAL_MS = 150;
const MIN_INTERVAL_MS = 70;
const SPEEDUP_PER_POINT_MS = 4;
const START_LENGTH = 3;
const SWIPE_MIN_PX = 20;
const MAX_QUEUED_TURNS = 2;
const HIGHSCORE_KEY = "dropzz-snake-highscore";
const BLOCKING_OVERLAYS = ".palette.is-open, .lightbox.is-open";

const UP = { x: 0, y: -1 };
const DOWN = { x: 0, y: 1 };
const LEFT = { x: -1, y: 0 };
const RIGHT = { x: 1, y: 0 };
const KEY_DIRECTIONS = {
  ArrowUp: UP, w: UP,
  ArrowDown: DOWN, s: DOWN,
  ArrowLeft: LEFT, a: LEFT,
  ArrowRight: RIGHT, d: RIGHT,
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const samePoint = (a, b) => a.x === b.x && a.y === b.y;
const isOpposite = (a, b) => a.x === -b.x && a.y === -b.y;

function readHighscore() {
  try {
    return Number(localStorage.getItem(HIGHSCORE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveHighscore(score) {
  try {
    localStorage.setItem(HIGHSCORE_KEY, String(score));
  } catch {
    // Ohne localStorage gibt es eben keinen dauerhaften Rekord.
  }
}

export function startSnake(host, terminal, onExit) {
  const cols = clamp(Math.floor((terminal.clientWidth - 60) / CELL_PITCH_PX), 12, 26);
  const rows = clamp(Math.floor((terminal.clientHeight - 120) / CELL_PITCH_PX), 8, 16);
  const highscore = readHighscore();

  host.classList.add("snake");
  host.innerHTML = `
    <div class="snake-board" style="--snake-cols:${cols}" tabindex="-1" aria-label="Snake-Spielfeld"></div>
    <div class="snake-status"><span class="snake-score"></span><span class="snake-hint"></span></div>`;
  const board = host.querySelector(".snake-board");
  const scoreLabel = host.querySelector(".snake-score");
  const hintLabel = host.querySelector(".snake-hint");

  const cells = Array.from({ length: cols * rows }, () => {
    const cell = document.createElement("i");
    board.appendChild(cell);
    return cell;
  });

  const start = { x: Math.floor(cols / 3), y: Math.floor(rows / 2) };
  const snake = Array.from({ length: START_LENGTH }, () => ({ ...start }));
  const turns = [];
  let direction = null;
  let food = null;
  let score = 0;
  let state = "ready";
  let isOnScreen = true;
  let elapsed = 0;
  let lastFrame = 0;
  let frameId = 0;

  const interval = () => Math.max(MIN_INTERVAL_MS, START_INTERVAL_MS - score * SPEEDUP_PER_POINT_MS);

  function placeFood() {
    const free = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!snake.some((part) => part.x === x && part.y === y)) free.push({ x, y });
      }
    }
    food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function setHint(text) {
    hintLabel.textContent = text;
  }

  function render() {
    cells.forEach((cell) => (cell.className = ""));
    snake.forEach((part, index) => {
      cells[part.y * cols + part.x].className = index === 0 ? "is-head" : "is-body";
    });
    if (food) cells[food.y * cols + food.x].className = "is-food";
    const record = Math.max(highscore, score);
    scoreLabel.textContent = `Punkte ${score} · Rekord ${record}`;
  }

  function steer(next) {
    if (state === "over") return;
    const last = turns.at(-1) || direction;
    const allowed = !last || (!samePoint(next, last) && !isOpposite(next, last));
    if (allowed && turns.length < MAX_QUEUED_TURNS) turns.push(next);
    if (state !== "running" && (direction || turns.length)) resume();
  }

  function resume() {
    state = "running";
    setHint("Leertaste Pause · Esc beendet");
    lastFrame = performance.now();
    elapsed = 0;
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(loop);
  }

  function pause(reason = "Pause · Pfeiltaste zum Weiterspielen") {
    if (state !== "running") return;
    state = "paused";
    cancelAnimationFrame(frameId);
    setHint(reason);
  }

  function step() {
    if (turns.length) direction = turns.shift();
    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    const eats = food && samePoint(head, food);
    const body = eats ? snake : snake.slice(0, -1);
    const hitsWall = head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows;

    if (hitsWall || body.some((part) => samePoint(part, head))) {
      finish(false);
      return;
    }

    snake.unshift(head);
    if (eats) {
      score++;
      placeFood();
      if (!food) {
        render();
        finish(true);
        return;
      }
    } else {
      snake.pop();
    }
    render();
  }

  function loop(now) {
    // Nach einem Tab-Wechsel nicht mehrere Schritte auf einmal nachholen.
    elapsed += Math.min(now - lastFrame, 250);
    lastFrame = now;
    while (state === "running" && elapsed >= interval()) {
      elapsed -= interval();
      step();
    }
    if (state === "running") frameId = requestAnimationFrame(loop);
  }

  function finish(hasWon) {
    if (state === "over") return;
    state = "over";
    cancelAnimationFrame(frameId);
    document.removeEventListener("keydown", onKeydown);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    observer?.disconnect();
    host.classList.add("is-over");
    setHint(hasWon ? "Das ganze Feld gefüllt!" : "Game over");

    const isNewRecord = score > highscore;
    if (isNewRecord) saveHighscore(score);
    onExit({ score, highscore: Math.max(score, highscore), isNewRecord, hasWon });
  }

  function onKeydown(event) {
    if (document.querySelector(BLOCKING_OVERLAYS)) return;
    if (event.target instanceof Element && event.target.closest("input, textarea")) return;
    if (!isOnScreen || event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "Escape") {
      event.preventDefault();
      finish(false);
    } else if (key === " ") {
      event.preventDefault();
      if (state === "running") pause();
      else if (direction) resume();
    } else if (KEY_DIRECTIONS[key]) {
      event.preventDefault();
      steer(KEY_DIRECTIONS[key]);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) pause();
  }

  let swipeStart = null;
  board.addEventListener("pointerdown", (event) => {
    swipeStart = { x: event.clientX, y: event.clientY };
  });
  board.addEventListener("pointerup", (event) => {
    if (!swipeStart) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) {
      if (state === "running") pause();
      else steer(direction || RIGHT);
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? RIGHT : LEFT);
    else steer(dy > 0 ? DOWN : UP);
  });

  const observer =
    "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          isOnScreen = entry.isIntersecting;
          if (!isOnScreen) pause();
        })
      : null;
  observer?.observe(board);

  document.addEventListener("keydown", onKeydown);
  document.addEventListener("visibilitychange", onVisibilityChange);

  placeFood();
  render();
  setHint("Pfeiltasten, WASD oder wischen zum Starten · Esc beendet");
  board.focus({ preventScroll: true });
}
