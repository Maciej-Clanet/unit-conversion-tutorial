const STORAGE_KEY = "unit-conversion-workshop-state";
const DEFAULT_FEEDBACK =
  "Your feedback will appear here after you check an answer.";

const UNIT_POWERS = {
  B: 0,
  KB: 1,
  MB: 2,
  GB: 3,
  TB: 4,
};

const ALLOWED_TARGET_UNITS = {
  B: ["b", "byte", "bytes"],
  KB: ["kb", "kib", "kilobyte", "kilobytes", "kibibyte", "kibibytes"],
  MB: ["mb", "mib", "megabyte", "megabytes", "mebibyte", "mebibytes"],
  GB: ["gb", "gib", "gigabyte", "gigabytes", "gibibyte", "gibibytes"],
  TB: ["tb", "tib", "terabyte", "terabytes", "tebibyte", "tebibytes"],
};

const TASKS = [
  { id: 1, level: "Warm-Up", value: 2048, from: "KB", to: "MB" },
  { id: 2, level: "Warm-Up", value: 3, from: "MB", to: "KB" },
  { id: 3, level: "Warm-Up", value: 5120, from: "B", to: "KB" },
  { id: 4, level: "Core", value: 1.5, from: "GB", to: "MB" },
  { id: 5, level: "Core", value: 6144, from: "MB", to: "GB" },
  { id: 6, level: "Core", value: 750, from: "MB", to: "GB" },
  { id: 7, level: "Core", value: 12288, from: "KB", to: "MB" },
  { id: 8, level: "Core", value: 0.5, from: "GB", to: "KB" },
  { id: 9, level: "Challenge", value: 256, from: "MB", to: "B" },
  { id: 10, level: "Challenge", value: 2.5, from: "GB", to: "B" },
  { id: 11, level: "Challenge", value: 1.2, from: "TB", to: "GB" },
  { id: 12, level: "Challenge", value: 1048576, from: "B", to: "MB" },
];

const taskGrid = document.querySelector("#task-grid");
const progressPill = document.querySelector("#progress-pill");
const resetButton = document.querySelector("#reset-button");
const completedTaskIds = new Set();

const enhancedTasks = TASKS.map((task) => ({
  ...task,
  decimalAnswer: convertUnit(task.value, task.from, task.to, 1000),
  binaryAnswer: convertUnit(task.value, task.from, task.to, 1024),
}));

renderTasks(enhancedTasks);
restoreSavedState();
updateProgress();

taskGrid.addEventListener("submit", (event) => {
  event.preventDefault();

  const form = event.target.closest(".task-form");

  if (!form) {
    return;
  }

  const taskId = Number(form.dataset.taskId);
  const task = enhancedTasks.find((item) => item.id === taskId);

  if (!task) {
    return;
  }

  const card = form.closest(".task-card");
  const input = form.querySelector(".task-input");
  const feedback = card.querySelector(".feedback");
  const parsedAnswer = parseAnswer(input.value, task.to);

  if (!parsedAnswer.valid) {
    completedTaskIds.delete(task.id);
    setFeedback(
      card,
      feedback,
      "incorrect",
      "Type a number, or a number with the matching unit. Example: 2.05 or 2.05 MB."
    );
    updateProgress();
    saveState();
    return;
  }

  const isCorrect = answerMatchesTask(parsedAnswer.value, task);

  if (isCorrect) {
    completedTaskIds.add(task.id);
    setFeedback(
      card,
      feedback,
      "correct",
      `Correct. Decimal: ${formatAnswer(task.decimalAnswer)} ${task.to}. Binary: ${formatAnswer(task.binaryAnswer)} ${task.to}.`
    );
  } else {
    completedTaskIds.delete(task.id);
    setFeedback(
      card,
      feedback,
      "incorrect",
      `Not quite. Accepted answers include ${formatAnswer(task.decimalAnswer)} ${task.to} using base 1000 and ${formatAnswer(task.binaryAnswer)} ${task.to} using base 1024.`
    );
  }

  updateProgress();
  saveState();
});

taskGrid.addEventListener("input", (event) => {
  const input = event.target.closest(".task-input");

  if (!input) {
    return;
  }

  const card = input.closest(".task-card");
  const taskId = Number(card.dataset.taskId);
  const feedback = card.querySelector(".feedback");

  completedTaskIds.delete(taskId);
  resetCardState(card, feedback);
  updateProgress();
  saveState();
});

resetButton.addEventListener("click", () => {
  completedTaskIds.clear();

  document.querySelectorAll(".task-card").forEach((card) => {
    const feedback = card.querySelector(".feedback");
    resetCardState(card, feedback);
  });

  document.querySelectorAll(".task-input").forEach((input) => {
    input.value = "";
  });

  clearSavedState();
  updateProgress();
});

function renderTasks(tasks) {
  taskGrid.innerHTML = tasks
    .map((task) => {
      const direction = getDirectionHint(task.from, task.to);

      return `
        <article class="task-card" data-task-id="${task.id}">
          <div class="task-top">
            <span class="task-label">${task.level}</span>
            <h3 class="task-title">Convert ${formatPromptNumber(task.value)} ${task.from} to ${task.to}</h3>
            <p class="task-note">Type the answer in ${task.to}.</p>
          </div>

          <form class="task-form" data-task-id="${task.id}">
            <label class="sr-only" for="task-${task.id}">
              Answer for task ${task.id}
            </label>

            <div class="answer-wrap">
              <input
                id="task-${task.id}"
                class="task-input"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                placeholder="Enter your answer"
              />
              <span class="unit-pill">${task.to}</span>
            </div>

            <button type="submit">Check answer</button>
          </form>

          <p class="task-hint">${direction}</p>
          <div class="feedback is-empty" aria-live="polite">
            ${DEFAULT_FEEDBACK}
          </div>
        </article>
      `;
    })
    .join("");
}

function restoreSavedState() {
  const savedState = getSavedState();

  if (!savedState?.tasks) {
    return;
  }

  Object.entries(savedState.tasks).forEach(([taskId, taskState]) => {
    const card = taskGrid.querySelector(`[data-task-id="${taskId}"]`);

    if (!card) {
      return;
    }

    const input = card.querySelector(".task-input");
    const feedback = card.querySelector(".feedback");
    input.value = taskState.inputValue ?? "";

    if (taskState.status === "correct") {
      completedTaskIds.add(Number(taskId));
    } else {
      completedTaskIds.delete(Number(taskId));
    }

    if (taskState.status === "correct" || taskState.status === "incorrect") {
      setFeedback(card, feedback, taskState.status, taskState.message);
      return;
    }

    resetCardState(card, feedback);
  });
}

function getSavedState() {
  try {
    const rawState = window.localStorage.getItem(STORAGE_KEY);
    return rawState ? JSON.parse(rawState) : null;
  } catch (error) {
    return null;
  }
}

function saveState() {
  const state = {
    tasks: {},
  };

  document.querySelectorAll(".task-card").forEach((card) => {
    const taskId = card.dataset.taskId;
    const input = card.querySelector(".task-input");
    const feedback = card.querySelector(".feedback");

    state.tasks[taskId] = {
      inputValue: input.value,
      status: getFeedbackStatus(feedback),
      message: feedback.textContent.trim() || DEFAULT_FEEDBACK,
    };
  });

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    return;
  }
}

function clearSavedState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    return;
  }
}

function getFeedbackStatus(feedback) {
  if (feedback.classList.contains("is-correct")) {
    return "correct";
  }

  if (feedback.classList.contains("is-incorrect")) {
    return "incorrect";
  }

  return "empty";
}

function resetCardState(card, feedback) {
  card.classList.remove("is-correct", "is-incorrect");
  feedback.className = "feedback is-empty";
  feedback.textContent = DEFAULT_FEEDBACK;
}

function convertUnit(value, fromUnit, toUnit, base) {
  const powerDifference = UNIT_POWERS[fromUnit] - UNIT_POWERS[toUnit];
  return value * base ** powerDifference;
}

function getDirectionHint(fromUnit, toUnit) {
  const stepDifference = UNIT_POWERS[toUnit] - UNIT_POWERS[fromUnit];
  const stepCount = Math.abs(stepDifference);
  const stepWord = stepCount === 1 ? "step" : "steps";

  if (stepDifference > 0) {
    return `Hint: ${toUnit} is a larger unit, so divide ${stepCount} ${stepWord}.`;
  }

  return `Hint: ${toUnit} is a smaller unit, so multiply ${stepCount} ${stepWord}.`;
}

function parseAnswer(rawValue, expectedUnit) {
  const cleanedValue = rawValue.trim().replaceAll(",", "");

  if (!cleanedValue) {
    return { valid: false };
  }

  const match = cleanedValue.match(/^([-+]?(?:\d+\.?\d*|\.\d+))(?:\s*([a-zA-Z]+))?$/);

  if (!match) {
    return { valid: false };
  }

  const value = Number(match[1]);
  const suppliedUnit = match[2]?.toLowerCase();

  if (!Number.isFinite(value)) {
    return { valid: false };
  }

  if (suppliedUnit && !ALLOWED_TARGET_UNITS[expectedUnit].includes(suppliedUnit)) {
    return { valid: false };
  }

  return { valid: true, value };
}

function answerMatchesTask(userValue, task) {
  const possibleAnswers = [task.decimalAnswer, task.binaryAnswer];

  return possibleAnswers.some((expected) => isAcceptedAnswer(userValue, expected));
}

function isAcceptedAnswer(userValue, expectedValue) {
  if (almostEqual(userValue, expectedValue)) {
    return true;
  }

  const roundedAnswers = [2, 3].map((places) => Number(expectedValue.toFixed(places)));

  return roundedAnswers.some((roundedValue) => almostEqual(userValue, roundedValue));
}

function almostEqual(first, second) {
  return Math.abs(first - second) < 1e-9;
}

function formatAnswer(value) {
  if (Number.isInteger(value)) {
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
    }).format(value);
  }

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3,
  }).format(value);
}

function formatPromptNumber(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3,
  }).format(value);
}

function setFeedback(card, feedback, state, message) {
  card.classList.remove("is-correct", "is-incorrect");
  feedback.className = "feedback";
  feedback.textContent = message;

  if (state === "correct") {
    card.classList.add("is-correct");
    feedback.classList.add("is-correct");
    return;
  }

  card.classList.add("is-incorrect");
  feedback.classList.add("is-incorrect");
}

function updateProgress() {
  progressPill.textContent = `${completedTaskIds.size} / ${enhancedTasks.length} completed`;
}
