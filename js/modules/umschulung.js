import { select, selectAll, onFirstVisible, restartAnimation } from "../utils/dom.js";
import { today, parseDate, daysBetween, formatDate } from "../utils/dates.js";

const timeline = select("#timeline");
const steps = selectAll("li", timeline);
const stepDates = steps.map((step) => parseDate(step.dataset.date));

function milestoneDate(name) {
  return parseDate(select(`[data-milestone="${name}"]`, timeline).dataset.date);
}

function calculateProgress() {
  const startDate = milestoneDate("start");
  const examDate = milestoneDate("exam");
  const endDate = milestoneDate("end");
  const totalDays = daysBetween(startDate, endDate) + 1;
  const currentDay = Math.max(0, Math.min(totalDays, daysBetween(startDate, today) + 1));

  return {
    startDate,
    examDate,
    endDate,
    totalDays,
    currentDay,
    percent: Math.round((currentDay / totalDays) * 100),
    daysUntilExam: Math.max(0, daysBetween(today, examDate)),
  };
}

export const trainingProgress = calculateProgress();

function markSteps() {
  let nextStepMarked = false;
  steps.forEach((step, index) => {
    if (stepDates[index] <= today) {
      step.classList.add("is-done");
    } else if (!nextStepMarked) {
      step.classList.add("is-next");
      nextStepMarked = true;
    }
  });
}

function calculateTimelineFill() {
  const lastIndex = stepDates.length - 1;
  if (today >= stepDates[lastIndex]) return 100;

  const sharePerStep = 100 / stepDates.length;
  let fill = 0;
  for (let index = 0; index < lastIndex; index++) {
    if (today >= stepDates[index]) {
      const sectionLength = stepDates[index + 1] - stepDates[index];
      const sectionProgress = Math.min(1, (today - stepDates[index]) / sectionLength);
      fill = (index + sectionProgress) * sharePerStep;
    }
  }
  return fill;
}

const COUNTDOWN_UNITS = [
  { label: "Tage", ms: 24 * 60 * 60 * 1000 },
  { label: "Std", ms: 60 * 60 * 1000 },
  { label: "Min", ms: 60 * 1000 },
  { label: "Sek", ms: 1000 },
];

function startExamCountdown(element, label, examDate) {
  element.classList.add("countdown");
  element.innerHTML = COUNTDOWN_UNITS.map(
    (unit) => `<span class="countdown-unit"><span class="countdown-value">–</span><small>${unit.label}</small></span>`,
  ).join("");
  const values = selectAll(".countdown-value", element);

  const tick = () => {
    let remaining = examDate - Date.now();
    if (remaining <= 0) {
      element.classList.remove("countdown");
      element.textContent = "geschafft";
      label.textContent = `Erste IHK-Prüfung am ${formatDate(examDate)}`;
      return;
    }
    COUNTDOWN_UNITS.forEach((unit, index) => {
      const amount = Math.floor(remaining / unit.ms);
      remaining -= amount * unit.ms;
      const text = index === 0 ? String(amount) : String(amount).padStart(2, "0");
      if (values[index].textContent !== text) {
        values[index].textContent = text;
        restartAnimation(values[index], "is-flipping");
      }
    });
    setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  };
  tick();
}

function renderProgressCards() {
  const { currentDay, totalDays, percent, daysUntilExam, startDate, examDate } = trainingProgress;
  const hasStarted = currentDay > 0;
  const examAhead = daysUntilExam > 0;

  select("#progress-day").textContent = hasStarted ? `${currentDay} / ${totalDays}` : "–";
  select("#progress-day-label").textContent = hasStarted
    ? "Tage der Umschulung"
    : `Die Umschulung startet am ${formatDate(startDate)}`;
  select("#progress-percent").textContent = `${percent} %`;
  const examValue = select("#progress-exam");
  const examLabel = select("#progress-exam-label");
  if (examAhead) {
    examLabel.textContent = `bis zur ersten IHK-Prüfung am ${formatDate(examDate)}`;
    startExamCountdown(examValue, examLabel, examDate);
  } else {
    examValue.textContent = "geschafft";
    examLabel.textContent = `Erste IHK-Prüfung am ${formatDate(examDate)}`;
  }
}

export function initTimeline() {
  markSteps();

  const marker = document.createElement("span");
  marker.className = "timeline-marker";
  marker.title = "Heute";
  timeline.appendChild(marker);

  renderProgressCards();

  const fill = calculateTimelineFill();
  onFirstVisible(
    timeline,
    () => {
      timeline.style.setProperty("--timeline-fill", `${fill.toFixed(2)}%`);
      select("#progress-bar-fill").style.width = `${trainingProgress.percent}%`;
    },
    { threshold: 0.4 },
  );
}
