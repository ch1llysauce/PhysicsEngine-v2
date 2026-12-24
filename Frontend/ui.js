import { computeTelemetry } from "./physics.js";
import { LESSON_EQUATIONS } from "./equations.js";

export const MAX_BALLS = 10;

export const LESSON_CONFIG = {
  freefall: {
    title: "Free Fall",
    description: "Drop or toss an object under gravity and observe bounce energy loss.",
    predictPrompt: "Click on the canvas to predict where the 1st bounce will peak!",
    challenge: {
      label: "Goal: Adjust Restitution so the 1st bounce peaks inside the green target (6.4 m).",
      highlightField: "restitution",
      targetX: 4,
      targetY: 6.4,
      toleranceM: 1.6,
      defaults: { gravity: 9.8, initVel: 0, initHeight: 10, initX: 4, restitution: 0.5 }
    },
    fields: [
      { id: "initHeight", label: "Drop Height", unit: "m", value: 10, min: 0, max: 50, step: 0.5 },
      { id: "restitution", label: "Restitution", unit: "e", value: 0.8, min: 0, max: 1, step: 0.05 },
      { id: "gravity", label: "Gravity", unit: "m/s²", value: 9.8, min: 1, max: 25, step: 0.1 },
      { id: "initVel", label: "Initial Vy", unit: "m/s", value: 0, min: -25, max: 25, step: 0.5 },
      { id: "initX", label: "Position X", unit: "m", value: 4, min: 1, max: 80, step: 0.5 }
    ]
  },
  kinematics: {
    title: "Kinematics",
    description: "Launch projectiles with initial velocity and constant acceleration.",
    predictPrompt: "Click on the canvas where you think the ball will land!",
    challenge: {
      label: "Goal: Adjust Launch Vx & Launch Vy so the ball lands inside the target (x = 20 m).",
      highlightField: "initVelX",
      targetX: 20,
      targetY: 0,
      toleranceM: 2.0,
      defaults: { initX: 0, initY: 0, initVelX: 8, initVelY: 8, accelX: 0, accelY: -9.8 }
    },
    fields: [
      { id: "initVelX", label: "Launch Vx", unit: "m/s", value: 10, min: -20, max: 25, step: 0.5 },
      { id: "initVelY", label: "Launch Vy", unit: "m/s", value: 10, min: -15, max: 25, step: 0.5 },
      { id: "accelX", label: "Accel X", unit: "m/s²", value: 0, min: -10, max: 10, step: 0.5 },
      { id: "accelY", label: "Accel Y", unit: "m/s²", value: -9.8, min: -20, max: 5, step: 0.2 },
      { id: "initX", label: "Start X", unit: "m", value: 0, min: 0, max: 80, step: 0.5 },
      { id: "initY", label: "Start Height", unit: "m", value: 0, min: 0, max: 30, step: 0.5 }
    ]
  },
  forces: {
    title: "Forces & Motion",
    description: "Apply force at any angle and see Newton's Second Law (F = ma) in action.",
    predictPrompt: "Click where you think the ball will reach during the run!",
    challenge: {
      label: "Goal: Adjust Applied Force & Force Angle so the ball hits the target (18 m, 8 m).",
      highlightField: "force",
      targetX: 18,
      targetY: 8,
      toleranceM: 2.4,
      defaults: { force: 15, mass: 1, angle: 45, initVelX: 0, initVelY: 0, initX: 0, initY: 0, useGravity: true }
    },
    fields: [
      { id: "force", label: "Applied Force", unit: "N", value: 15, min: 0, max: 40, step: 0.5 },
      { id: "angle", label: "Force Angle", unit: "°", value: 35, min: -90, max: 90, step: 1 },
      { id: "mass", label: "Mass", unit: "kg", value: 1, min: 0.2, max: 10, step: 0.1 },
      { id: "initVelX", label: "Initial Vx", unit: "m/s", value: 0, min: -15, max: 15, step: 0.5 },
      { id: "initVelY", label: "Initial Vy", unit: "m/s", value: 0, min: -15, max: 15, step: 0.5 },
      { id: "initX", label: "Start X", unit: "m", value: 0, min: 0, max: 80, step: 0.5 },
      { id: "initY", label: "Start Height", unit: "m", value: 0, min: 0, max: 30, step: 0.5 },
      { id: "useGravity", label: "Include Gravity", type: "checkbox", checked: true }
    ]
  },
  friction: {
    title: "Friction",
    description: "Slide an object across the floor and see how friction (μ) brings it to a stop.",
    predictPrompt: "Click along the floor to predict the exact stopping spot!",
    challenge: {
      label: "Goal: Adjust Friction (μ) or Slide Speed Vx so the ball stops inside x = 12 m.",
      highlightField: "friction",
      targetX: 12,
      targetY: 0,
      toleranceM: 1.8,
      defaults: { mass: 1, friction: 0.35, initVelX: 10, initVelY: 0, initX: 0, initY: 0, gravity: 9.8 }
    },
    fields: [
      { id: "friction", label: "Friction (μ)", unit: "", value: 0.4, min: 0.05, max: 1.5, step: 0.05 },
      { id: "initVelX", label: "Slide Speed Vx", unit: "m/s", value: 10, min: 0, max: 25, step: 0.5 },
      { id: "gravity", label: "Gravity", unit: "m/s²", value: 9.8, min: 1, max: 25, step: 0.1 },
      { id: "mass", label: "Mass", unit: "kg", value: 1, min: 0.2, max: 10, step: 0.1 },
      { id: "initX", label: "Start X", unit: "m", value: 0, min: 0, max: 80, step: 0.5 },
      { id: "initY", label: "Drop Height", unit: "m", value: 0, min: 0, max: 30, step: 0.5 }
    ]
  },
  workEnergy: {
    title: "Work & Energy",
    description: "Watch Potential Energy (mgh) convert into Kinetic Energy (½mv²) and heat loss.",
    predictPrompt: "Click on the canvas to predict the 1st bounce height!",
    challenge: {
      label: "Goal: Adjust Drop Height & Restitution so the 1st bounce peaks at (5 m, 6 m).",
      highlightField: "restitution",
      targetX: 5,
      targetY: 6,
      toleranceM: 1.6,
      defaults: { mass: 2, gravity: 9.8, initX: 5, initHeight: 10, restitution: 0.7, initVelX: 0, initVelY: 0 }
    },
    fields: [
      { id: "initHeight", label: "Drop Height", unit: "m", value: 10, min: 0, max: 50, step: 0.5 },
      { id: "restitution", label: "Restitution", unit: "e", value: 0.85, min: 0, max: 1, step: 0.05 },
      { id: "mass", label: "Mass", unit: "kg", value: 2, min: 0.2, max: 10, step: 0.2 },
      { id: "gravity", label: "Gravity", unit: "m/s²", value: 9.8, min: 1, max: 25, step: 0.1 },
      { id: "initX", label: "Position X", unit: "m", value: 5, min: 1, max: 80, step: 0.5 },
      { id: "initVelX", label: "Initial Vx", unit: "m/s", value: 0, min: -15, max: 15, step: 0.5 }
    ]
  }
};

export function generateChallenge(lesson) {
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  switch (lesson) {
    case "freefall": {
      const initHeight = pick([8, 9, 10, 11, 12, 13, 14]);
      const initX = randInt(3, 16);
      const secretE = pick([0.45, 0.55, 0.65, 0.75, 0.8, 0.85]);
      const targetY = Number((secretE * secretE * initHeight).toFixed(2));
      const startE = secretE >= 0.65 ? 0.35 : 0.9;
      return {
        label: `Goal: Adjust Restitution so the 1st bounce peaks inside the green target (${targetY.toFixed(2)} m).`,
        highlightField: "restitution",
        targetX: initX,
        targetY,
        toleranceM: 1.6,
        defaults: { gravity: 9.8, initVel: 0, initHeight, initX, restitution: startE }
      };
    }

    case "workEnergy": {
      const initHeight = pick([8, 10, 12, 14]);
      const initX = randInt(4, 18);
      const mass = pick([1, 1.5, 2, 2.5, 3]);
      const secretE = pick([0.45, 0.55, 0.65, 0.75, 0.85]);
      const targetY = Number((secretE * secretE * initHeight).toFixed(2));
      const startE = secretE >= 0.65 ? 0.35 : 0.9;
      return {
        label: `Goal: Adjust Restitution so the 1st bounce peaks at (${initX} m, ${targetY.toFixed(2)} m).`,
        highlightField: "restitution",
        targetX: initX,
        targetY,
        toleranceM: 1.6,
        defaults: { mass, gravity: 9.8, initX, initHeight, restitution: startE, initVelX: 0, initVelY: 0 }
      };
    }

    case "kinematics": {
      const targetX = randInt(11, 30);
      return {
        label: `Goal: Adjust Launch Vx & Launch Vy so the ball lands inside the target (x = ${targetX} m).`,
        highlightField: "initVelX",
        targetX,
        targetY: 0,
        toleranceM: 2.0,
        defaults: { initX: 0, initY: 0, initVelX: 5, initVelY: 7, accelX: 0, accelY: -9.8 }
      };
    }

    case "friction": {
      const targetX = randInt(8, 25);
      const startFriction = targetX >= 15 ? 0.85 : 0.2;
      return {
        label: `Goal: Adjust Friction (μ) or Slide Speed Vx so the ball stops inside x = ${targetX} m.`,
        highlightField: "friction",
        targetX,
        targetY: 0,
        toleranceM: 1.8,
        defaults: { mass: 1, friction: startFriction, initVelX: 12, initVelY: 0, initX: 0, initY: 0, gravity: 9.8 }
      };
    }

    case "forces": {
      const secretForce = randInt(18, 28);
      const secretAngle = pick([40, 45, 50, 55, 60, 65]);
      const rad = (secretAngle * Math.PI) / 180;
      const ax = secretForce * Math.cos(rad);
      const ay = secretForce * Math.sin(rad) - 9.8;
      const t = 1.4;
      const targetX = Number(Math.min(34, Math.max(8, 0.5 * ax * t * t)).toFixed(1));
      const targetY = Number(Math.min(15, Math.max(2.5, 0.5 * ay * t * t)).toFixed(1));
      return {
        label: `Goal: Adjust Applied Force & Force Angle so the ball passes through (${targetX} m, ${targetY} m).`,
        highlightField: "force",
        targetX,
        targetY,
        toleranceM: 2.4,
        defaults: { force: 12, mass: 1, angle: 35, initVelX: 0, initVelY: 0, initX: 0, initY: 0, useGravity: true }
      };
    }

    default:
      return null;
  }
}

export function renderLessonControls(lesson, handlers, overrides = null, highlightField = null) {
  const cfg = LESSON_CONFIG[lesson];
  const descEl = document.getElementById("lesson-description");
  const controlsEl = document.getElementById("controls");
  const promptEl = document.getElementById("predictPromptText");

  if (!cfg || !controlsEl) return;

  if (descEl) descEl.textContent = cfg.description;
  if (promptEl) promptEl.textContent = cfg.predictPrompt;

  const fieldsHtml = cfg.fields
    .map((f) => {
      if (f.type === "checkbox") {
        const checked = overrides && overrides[f.id] !== undefined ? overrides[f.id] : f.checked;
        return `
          <label class="field-checkbox">
            <input type="checkbox" id="${f.id}" ${checked ? "checked" : ""} />
            <span>${f.label}</span>
          </label>
        `;
      }
      const val = overrides && overrides[f.id] !== undefined ? overrides[f.id] : f.value;
      const isHighlighted = highlightField === f.id;
      return `
        <div class="slider-field ${isHighlighted ? "slider-highlight" : ""}">
          <div class="slider-header">
            <label for="${f.id}">${f.label}</label>
            <div class="num-unit-wrap">
              <input type="number" class="num-input" id="${f.id}_num" value="${val}" min="${f.min}" max="${f.max}" step="${f.step}" aria-label="${f.label} value" />
              ${f.unit ? `<span class="unit-tag">${f.unit}</span>` : ""}
            </div>
          </div>
          <input type="range" id="${f.id}" value="${val}" min="${f.min}" max="${f.max}" step="${f.step}" />
        </div>
      `;
    })
    .join("");

  controlsEl.innerHTML = `
    <div class="controls-header-actions">
      <button id="challengeBtn" class="btn btn-sm btn-accent" type="button">Try Challenge</button>
      <button id="nextChallengeBtn" class="btn btn-sm btn-ghost hidden" type="button">New Challenge</button>
      <button id="spawnBtn" class="btn btn-sm btn-ghost" type="button">+ Add Ball</button>
      <button id="randomizeBtn" class="btn btn-sm btn-ghost" type="button">Randomize</button>
      <button id="clearExtraBtn" class="btn btn-sm btn-danger hidden" type="button">1 Ball Only</button>
    </div>
    <div id="ballSelector" class="ball-selector hidden"></div>
    <div class="sliders-list">${fieldsHtml}</div>
  `;

  document.getElementById("spawnBtn")?.addEventListener("click", handlers.onAddBall);
  document.getElementById("randomizeBtn")?.addEventListener("click", handlers.onRandomize);
  document.getElementById("clearExtraBtn")?.addEventListener("click", handlers.onResetSingleBall);
  document.getElementById("challengeBtn")?.addEventListener("click", handlers.onLoadChallenge);
  document.getElementById("nextChallengeBtn")?.addEventListener("click", handlers.onNextChallenge);

  for (const f of cfg.fields) {
    const rangeEl = document.getElementById(f.id);
    const numEl = document.getElementById(`${f.id}_num`);
    if (!rangeEl) continue;

    if (f.type === "checkbox") {
      rangeEl.addEventListener("change", () => handlers.onParamChange?.());
      continue;
    }

    rangeEl.addEventListener("input", () => {
      if (numEl) numEl.value = rangeEl.value;
      handlers.onParamChange?.();
    });

    numEl?.addEventListener("input", () => {
      const parsed = parseFloat(numEl.value);
      if (Number.isFinite(parsed)) {
        const clamped = Math.max(f.min, Math.min(f.max, parsed));
        rangeEl.value = String(clamped);
        handlers.onParamChange?.();
      }
    });

    const clampNumberBox = () => {
      const parsed = parseFloat(numEl.value);
      const clamped = Number.isFinite(parsed)
        ? Math.max(f.min, Math.min(f.max, parsed))
        : parseFloat(rangeEl.value);
      numEl.value = String(clamped);
      rangeEl.value = String(clamped);
      handlers.onParamChange?.();
    };
    numEl?.addEventListener("change", clampNumberBox);
    numEl?.addEventListener("blur", clampNumberBox);
    numEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        clampNumberBox();
        numEl.blur();
      }
    });
  }
}

const LESSON_DOT_COLORS = {
  freefall: "#0f62fe",
  kinematics: "#0f766e",
  forces: "#c2410c",
  friction: "#475569",
  workEnergy: "#15803d"
};

export function renderBallSelector(objects, selectedIdx, lesson, onSelectBall, disabled = false) {
  const el = document.getElementById("ballSelector");
  if (!el) return;

  if (!objects || objects.length <= 1) {
    el.classList.add("hidden");
    el.innerHTML = "";
    return;
  }

  el.classList.remove("hidden");
  const defaultColor = LESSON_DOT_COLORS[lesson] ?? "#2563eb";
  const pills = objects
    .map((obj, idx) => {
      const color = obj.customPalette?.fill ?? defaultColor;
      const num = obj.ballNum ?? idx + 1;
      return `
        <button type="button" class="ball-pill ${idx === selectedIdx ? "active" : ""}" data-ball-idx="${idx}" ${disabled ? "disabled" : ""}>
          <span class="ball-dot" style="background:${color}"></span>
          <span>Ball ${num}</span>
        </button>
      `;
    })
    .join("");

  el.innerHTML = `<span class="ball-selector-label">Edit:</span>${pills}`;
  el.querySelectorAll(".ball-pill").forEach((btn) => {
    btn.addEventListener("click", () => onSelectBall(parseInt(btn.dataset.ballIdx, 10)));
  });
}

export function updateMultiBallStats(objects, selectedIdx, lesson, onSelectBall) {
  const bar = document.getElementById("multiBallStats");
  if (!bar) return;

  if (!objects || objects.length <= 1) {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }

  bar.classList.remove("hidden");
  const defaultColor = LESSON_DOT_COLORS[lesson] ?? "#2563eb";

  // Rebuild DOM only when ball count or active selection changes; otherwise update text in place
  const needsRebuild =
    bar.childElementCount !== objects.length ||
    Number(bar.dataset.selectedIdx) !== selectedIdx ||
    bar.dataset.lesson !== lesson;

  if (needsRebuild) {
    bar.dataset.selectedIdx = String(selectedIdx);
    bar.dataset.lesson = String(lesson);
    bar.innerHTML = objects
      .map((obj, idx) => {
        const color = obj.customPalette?.fill ?? defaultColor;
        const num = obj.ballNum ?? idx + 1;
        return `
          <button type="button" class="mini-ball-stat ${idx === selectedIdx ? "active" : ""}" data-stat-idx="${idx}">
            <span class="ball-dot" style="background:${color}"></span>
            <strong>#${num}</strong>
            <span class="stat-text" id="miniStat_${idx}"></span>
          </button>
        `;
      })
      .join("");

    bar.querySelectorAll(".mini-ball-stat").forEach((btn) => {
      btn.addEventListener("click", () => onSelectBall(parseInt(btn.dataset.statIdx, 10)));
    });
  }

  objects.forEach((obj, idx) => {
    const textEl = document.getElementById(`miniStat_${idx}`);
    if (!textEl) return;
    const t = computeTelemetry(obj);
    if (lesson === "workEnergy") {
      textEl.textContent = `h:${t.height.toFixed(2)}m · PE:${t.pe.toFixed(0)}J · KE:${t.ke.toFixed(0)}J`;
    } else if (lesson === "freefall") {
      textEl.textContent = `h:${t.height.toFixed(2)}m · vy:${t.vy.toFixed(2)}m/s`;
    } else {
      textEl.textContent = `x:${t.x.toFixed(1)}m · h:${t.height.toFixed(1)}m · |v|:${t.speed.toFixed(2)}m/s`;
    }
  });
}

export function extractParamsFromObject(obj) {
  if (!obj) return {};
  return {
    initX: Number(obj.x.toFixed(2)),
    initHeight: Number(Math.max(0, obj.y - obj.radius).toFixed(2)),
    initY: Number(Math.max(0, obj.y - obj.radius).toFixed(2)),
    initVel: Number(obj.vy.toFixed(2)),
    initVelX: Number(obj.vx.toFixed(2)),
    initVelY: Number(obj.vy.toFixed(2)),
    gravity: obj.gravity,
    restitution: obj.restitution,
    friction: obj.friction,
    mass: obj.mass,
    force: obj.force,
    angle: obj.angleDeg,
    useGravity: obj.useGravity,
    accelX: obj.accelX,
    accelY: obj.accelY
  };
}

export function syncSliderInputs(lesson, values) {
  const cfg = LESSON_CONFIG[lesson];
  if (!cfg || !values) return;
  for (const f of cfg.fields) {
    if (values[f.id] === undefined) continue;
    const rangeEl = document.getElementById(f.id);
    const numEl = document.getElementById(`${f.id}_num`);
    if (!rangeEl) continue;
    if (f.type === "checkbox") {
      rangeEl.checked = Boolean(values[f.id]);
    } else {
      rangeEl.value = String(values[f.id]);
      if (numEl) numEl.value = String(values[f.id]);
    }
  }
}

export function readLessonParams(lesson) {
  const cfg = LESSON_CONFIG[lesson];
  const params = {};
  if (!cfg) return params;

  for (const f of cfg.fields) {
    const el = document.getElementById(f.id);
    if (!el) continue;
    params[f.id] = f.type === "checkbox" ? el.checked : parseFloat(el.value);
  }
  return params;
}

export function updateTelemetryReadout(obj, timeSec) {
  const timerEl = document.getElementById("timerDisplay");
  if (timerEl) timerEl.textContent = `t = ${timeSec.toFixed(2)} s`;

  const tel = computeTelemetry(obj);
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  set("telPos", `${tel.x.toFixed(2)}, ${tel.height.toFixed(2)} m`);
  set("telVel", `${tel.speed.toFixed(2)} m/s`);
  set("telAcc", `${tel.accelMag.toFixed(2)} m/s²`);
  set("telEnergy", `${tel.pe.toFixed(1)} / ${tel.ke.toFixed(1)} J`);
}

export function updatePredictionCard({ predictMode, prediction, evaluation, challenge, challengeResult, isFinished, isStarted, solvedCount = 0 }) {
  const cardTitle = document.getElementById("scoreCardTitle");
  const statusEl = document.getElementById("predictionStatus");
  const resultEl = document.getElementById("predictionResult");
  const clearPinBtn = document.getElementById("clearPinBtn");
  const challengeBanner = document.getElementById("challengeBanner");
  const predictBar = document.getElementById("predictBar");

  if (challengeBanner) {
    if (challenge) {
      challengeBanner.textContent = challenge.label;
      challengeBanner.classList.remove("hidden");
    } else {
      challengeBanner.classList.add("hidden");
    }
  }

  // Hide Predict bar during Challenge Mode so user has one crystal-clear objective
  if (predictBar) {
    predictBar.classList.toggle("hidden", Boolean(challenge));
  }

  if (cardTitle) {
    cardTitle.textContent = challenge ? `Challenge Progress (Solved: ${solvedCount})` : "Prediction & Score";
  }

  if (clearPinBtn) {
    clearPinBtn.classList.toggle("hidden", !prediction || isStarted || Boolean(challenge));
  }

  if (statusEl) {
    if (challenge) {
      if (isFinished && challengeResult) {
        statusEl.textContent = challengeResult.detailText;
      } else {
        statusEl.textContent = "Adjust the green-highlighted control above, then press Play to test!";
      }
    } else if (isFinished) {
      statusEl.textContent = "Run finished! Move a slider, drop a new pin, or click Play Again.";
    } else if (!predictMode) {
      statusEl.textContent = "Predict Mode is OFF. Turn it on to guess the outcome before pressing Play.";
    } else if (!prediction) {
      statusEl.textContent = "Click anywhere on the canvas to drop your prediction pin (optional).";
    } else {
      statusEl.textContent = `Pin placed at (${prediction.x.toFixed(2)} m, ${prediction.y.toFixed(2)} m). Press Play!`;
    }
  }

  if (resultEl) {
    if (!evaluation && !challengeResult) {
      resultEl.classList.add("hidden");
      resultEl.innerHTML = "";
    } else {
      const parts = [];
      if (evaluation && !challenge) {
        const badgeClass = evaluation.accuracy >= 85 ? "badge-good" : evaluation.accuracy >= 60 ? "badge-mid" : "badge-low";
        parts.push(`
          <div class="eval-row">
            <span class="badge ${badgeClass}">${evaluation.accuracy.toFixed(1)}% Accuracy</span>
            <span>${evaluation.metricLabel}: actual (${evaluation.actualX.toFixed(2)} m, ${evaluation.actualY.toFixed(2)} m) · off by <strong>${evaluation.errorMeters.toFixed(2)} m</strong></span>
          </div>
        `);
      }
      if (challengeResult) {
        const cBadge = challengeResult.passed ? "badge-good" : "badge-low";
        const cText = challengeResult.passed ? "CHALLENGE PASSED!" : challengeResult.hintText;
        parts.push(`<div class="eval-row"><span class="badge ${cBadge}">${cText}</span></div>`);
      }
      resultEl.innerHTML = parts.join("");
      resultEl.classList.remove("hidden");
    }
  }
}

export function syncActionButtons({ hasLesson, hasObjects, objectCount = 0, isStarted, isPaused, isFinished, isReplaying, hasFrames, hasChallenge }) {
  const startBtn = document.getElementById("startBtn");
  const finishBtn = document.getElementById("finishBtn");
  const replayBtn = document.getElementById("replayBtn");
  const resetBtn = document.getElementById("resetBtn");
  const spawnBtn = document.getElementById("spawnBtn");
  const randomizeBtn = document.getElementById("randomizeBtn");
  const clearExtraBtn = document.getElementById("clearExtraBtn");
  const challengeBtn = document.getElementById("challengeBtn");
  const nextChallengeBtn = document.getElementById("nextChallengeBtn");
  const predictToggle = document.getElementById("predictModeToggle");
  const exportBar = document.getElementById("sim-complete");
  const slider = document.getElementById("replaySlider");

  const runningOrReplaying = isStarted || isReplaying;
  const activelyPlaying = runningOrReplaying && !isPaused;

  if (spawnBtn) {
    spawnBtn.classList.toggle("hidden", hasChallenge);
    spawnBtn.disabled = !hasLesson || runningOrReplaying || isFinished || objectCount >= MAX_BALLS;
  }
  if (randomizeBtn) {
    randomizeBtn.classList.toggle("hidden", hasChallenge);
    randomizeBtn.disabled = !hasLesson || activelyPlaying;
  }
  if (clearExtraBtn) {
    clearExtraBtn.classList.toggle("hidden", hasChallenge || objectCount <= 1);
    clearExtraBtn.disabled = !hasLesson || runningOrReplaying;
  }
  if (challengeBtn) {
    challengeBtn.disabled = !hasLesson || activelyPlaying;
    challengeBtn.textContent = hasChallenge ? "Exit Challenge" : "Try Challenge";
  }
  if (nextChallengeBtn) {
    nextChallengeBtn.classList.toggle("hidden", !hasChallenge);
    nextChallengeBtn.disabled = !hasLesson || activelyPlaying;
  }
  if (predictToggle) predictToggle.disabled = !hasLesson || runningOrReplaying;

  document.querySelectorAll("#controls input").forEach((input) => {
    input.disabled = !hasLesson || runningOrReplaying;
  });

  const startLabel = document.getElementById("startBtnLabel");
  const startIcon = document.getElementById("startBtnIcon");
  const PLAY_PATH = '<path d="M4 2.5v11l9-5.5-9-5.5z"/>';
  const PAUSE_PATH = '<rect x="3.5" y="2.5" width="3" height="11" rx="0.8"/><rect x="9.5" y="2.5" width="3" height="11" rx="0.8"/>';

  if (startBtn) {
    if (isReplaying) {
      startBtn.disabled = false;
      if (startLabel) startLabel.textContent = isPaused ? "Resume Replay" : "Pause Replay";
      if (startIcon) startIcon.innerHTML = isPaused ? PLAY_PATH : PAUSE_PATH;
      startBtn.classList.toggle("btn-warn", isPaused);
    } else if (isStarted && !isFinished) {
      startBtn.disabled = false;
      if (startLabel) startLabel.textContent = isPaused ? "Resume" : "Pause";
      if (startIcon) startIcon.innerHTML = isPaused ? PLAY_PATH : PAUSE_PATH;
      startBtn.classList.toggle("btn-warn", isPaused);
    } else if (isFinished) {
      startBtn.disabled = false;
      if (startLabel) startLabel.textContent = "Play Again";
      if (startIcon) startIcon.innerHTML = PLAY_PATH;
      startBtn.classList.remove("btn-warn");
    } else {
      startBtn.disabled = !hasObjects;
      if (startLabel) startLabel.textContent = "Play";
      if (startIcon) startIcon.innerHTML = PLAY_PATH;
      startBtn.classList.remove("btn-warn");
    }
  }

  if (finishBtn) {
    finishBtn.classList.toggle("hidden", !isStarted || isFinished || isReplaying);
    finishBtn.disabled = !isStarted || isFinished || isReplaying;
  }
  if (replayBtn) replayBtn.disabled = !hasFrames || (isStarted && !isFinished);
  if (resetBtn) resetBtn.disabled = !hasLesson;

  if (exportBar) {
    exportBar.classList.toggle("hidden", !hasFrames || (isStarted && !isFinished));
  }

  if (slider) {
    slider.classList.toggle("hidden", !hasFrames || (isStarted && !isFinished));
  }
}

let lastRenderedLatex = "";

function renderMath(el, latexStr, fallbackText) {
  if (!el) return;
  if (window.katex && latexStr) {
    window.katex.render(latexStr, el, { throwOnError: false, displayMode: false });
  } else {
    el.textContent = fallbackText;
  }
}

export function renderEquationsPanel(lesson, activeEqId, onSelectEquation) {
  const listEl = document.getElementById("equationList");
  if (!listEl) return;

  lastRenderedLatex = "";
  const eqs = LESSON_EQUATIONS[lesson] ?? [];
  listEl.innerHTML = eqs
    .map(
      (eq) => `
        <button type="button" class="eq-pill ${eq.id === activeEqId ? "active" : ""}" data-eq-id="${eq.id}">
          <span class="eq-name">${eq.name}</span>
          <span class="eq-sym" data-eq-sym="${eq.id}"></span>
        </button>
      `
    )
    .join("");

  listEl.querySelectorAll(".eq-pill").forEach((btn) => {
    const eqId = btn.dataset.eqId;
    const eq = eqs.find((e) => e.id === eqId);
    const symEl = btn.querySelector(".eq-sym");
    if (eq && symEl) {
      renderMath(symEl, eq.latex, eq.symbolic);
    }
    btn.addEventListener("click", () => onSelectEquation(eqId));
  });
}

function ensureReadoutLayout(readoutEl) {
  let metaEl = readoutEl.querySelector(".eq-readout-meta");
  let exprEl = readoutEl.querySelector(".eq-readout-expr");
  let resultEl = readoutEl.querySelector(".eq-readout-result");
  if (!metaEl || !exprEl || !resultEl) {
    readoutEl.innerHTML = `
      <span class="eq-readout-meta"></span>
      <div class="eq-readout-body">
        <div class="eq-readout-expr"></div>
        <div class="eq-readout-result"></div>
      </div>
    `;
    metaEl = readoutEl.querySelector(".eq-readout-meta");
    exprEl = readoutEl.querySelector(".eq-readout-expr");
    resultEl = readoutEl.querySelector(".eq-readout-result");
  }
  return { metaEl, exprEl, resultEl };
}

export function updateEquationPanel(lesson, activeEqId, params, obj, simTime, showGuide, { isChallenge = false, isFinished = false } = {}) {
  const readoutEl = document.getElementById("equationReadout");
  const toggleEl = document.getElementById("showFormulaGuideToggle");
  const toggleLabelEl = document.getElementById("showGuideLabel");

  if (toggleEl) {
    toggleEl.checked = isChallenge ? false : showGuide;
    toggleEl.disabled = isChallenge;
  }
  if (toggleLabelEl) {
    toggleLabelEl.classList.toggle("hidden", isChallenge);
  }

  const eqs = LESSON_EQUATIONS[lesson] ?? [];
  const active = eqs.find((e) => e.id === activeEqId) ?? eqs[0];
  if (!active) {
    if (readoutEl) readoutEl.textContent = "No equations available for this lesson.";
    return null;
  }

  // Strict Challenge: show symbolic formula only before run finishes (no spoilers, no canvas guide)
  if (isChallenge && !isFinished) {
    const symKey = `challenge-sym:${active.id}`;
    if (readoutEl && symKey !== lastRenderedLatex) {
      lastRenderedLatex = symKey;
      readoutEl.classList.add("is-reference");
      const { metaEl, exprEl, resultEl } = ensureReadoutLayout(readoutEl);
      metaEl.textContent = "Reference Formula (Result Hidden During Challenge)";
      renderMath(exprEl, active.latex, active.symbolic);
      resultEl.textContent = "";
      resultEl.classList.add("hidden");
    }
    return null;
  }

  const res = active.evaluate(params, obj, simTime);
  const key = `${res.substitutedLatex || res.substituted}|${res.result || ""}`;
  if (readoutEl && key !== lastRenderedLatex) {
    lastRenderedLatex = key;
    readoutEl.classList.remove("is-reference");
    const { metaEl, exprEl, resultEl } = ensureReadoutLayout(readoutEl);
    metaEl.textContent = `Live Computation: ${active.name}`;
    renderMath(exprEl, res.substitutedLatex, res.substituted);
    if (res.result) {
      resultEl.textContent = res.result;
      resultEl.classList.remove("hidden");
    } else {
      resultEl.textContent = "";
      resultEl.classList.add("hidden");
    }
  }
  return !isChallenge && showGuide ? res.guide : null;
}
