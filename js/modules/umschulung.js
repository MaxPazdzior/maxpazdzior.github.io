import { select, selectAll, onFirstVisible } from "../utils/dom.js";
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

function renderProgressCards() {
  const { currentDay, totalDays, percent, daysUntilExam, startDate, examDate } = trainingProgress;
  const hasStarted = currentDay > 0;
  const examAhead = daysUntilExam > 0;

  select("#progress-day").textContent = hasStarted ? `${currentDay} / ${totalDays}` : "–";
  select("#progress-day-label").textContent = hasStarted
    ? "Tage der Umschulung"
    : `Die Umschulung startet am ${formatDate(startDate)}`;
  select("#progress-percent").textContent = `${percent} %`;
  select("#progress-exam").textContent = examAhead ? String(daysUntilExam) : "geschafft";
  select("#progress-exam-label").textContent = examAhead
    ? `Tage bis zur ersten IHK-Prüfung am ${formatDate(examDate)}`
    : `Erste IHK-Prüfung am ${formatDate(examDate)}`;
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
