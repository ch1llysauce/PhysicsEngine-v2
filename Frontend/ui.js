import {
  ENVIRONMENT_PRESETS,
  OBJECT_PRESETS,
  computeTelemetry,
  computeTerminalVelocity
} from "./physics.js";
import { getEquationsForLesson } from "./equations.js";

export const MAX_BALLS = 10;

export const DEMO_PRESETS = {
  "apollo15-earth": {
    id: "apollo15-earth",
    label: "Bowling vs. Ping-Pong (Earth Air)",
    lesson: "freefall",
    env: { planet: "earth", airDensity: 1.225, airDrag: true, showGhost: false, windX: 0 },
    balls: [
      { initX: 6, initHeight: 20, initVel: 0, gravity: 9.8, objectPreset: "bowling" },
      { initX: 16, initHeight: 20, initVel: 0, gravity: 9.8, objectPreset: "pingpong" }
    ]
  },
  "apollo15-moon": {
    id: "apollo15-moon",
    label: "Apollo 15 Drop (Moon Vacuum)",
    lesson: "freefall",
    env: { planet: "moon", airDensity: 0.0, airDrag: true, showGhost: false, windX: 0 },
    balls: [
      { initX: 6, initHeight: 20, initVel: 0, gravity: 1.62, objectPreset: "bowling" },
      { initX: 16, initHeight: 20, initVel: 0, gravity: 1.62, objectPreset: "pingpong" }
    ]
  },
  "tennis-headwind": {
    id: "tennis-headwind",
    label: "Tennis Serve vs. Headwind",
    lesson: "kinematics",
    env: { planet: "earth", airDensity: 1.225, airDrag: true, showGhost: true, ghostMode: "vacuum", windX: -12 },
    balls: [
      { initX: 0, initY: 1.5, initVelX: 20, initVelY: 14, accelX: 0, accelY: -9.8, objectPreset: "tennis" }
    ]
  },
  "mars-arc": {
    id: "mars-arc",
    label: "Mars vs. Earth Gravity Arc",
    lesson: "kinematics",
    env: { planet: "mars", airDensity: 0.02, airDrag: true, showGhost: true, ghostMode: "earth", windX: 0 },
    balls: [
      { initX: 0, initY: 0, initVelX: 12, initVelY: 14, accelX: 0, accelY: -3.72, objectPreset: "basketball" }
    ]
  }
};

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
      { id: "accelY", label: "Accel Y", unit: "m/s²", value: -9.8, min: -25, max: 5, step: 0.2 },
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
      { id: "mass", label: "Mass", unit: "kg", value: 1, min: 0.002, max: 10, step: 0.01 },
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
      { id: "mass", label: "Mass", unit: "kg", value: 1, min: 0.002, max: 10, step: 0.01 },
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
      { id: "mass", label: "Mass", unit: "kg", value: 2, min: 0.002, max: 10, step: 0.01 },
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

export function renderLessonControls(lesson, handlers, overrides = null, highlightField = null, envState = null) {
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
      const numStep = f.id === "mass" ? "any" : f.step;
      return `
        <div class="slider-field ${isHighlighted ? "slider-highlight" : ""}">
          <div class="slider-header">
            <label for="${f.id}">${f.label}</label>
            <div class="num-unit-wrap">
              <input type="number" class="num-input" id="${f.id}_num" value="${val}" min="${f.min}" max="${f.max}" step="${numStep}" aria-label="${f.label} value" />
              ${f.unit ? `<span class="unit-tag">${f.unit}</span>` : ""}
            </div>
          </div>
          <input type="range" id="${f.id}" value="${val}" min="${f.min}" max="${f.max}" step="${f.step}" />
        </div>
      `;
    })
    .join("");

  const planetPillsHtml = Object.values(ENVIRONMENT_PRESETS)
    .map(
      (p) => `<button type="button" class="env-pill ${envState?.planet === p.id ? "active" : ""}" data-planet="${p.id}">${p.label}</button>`
    )
    .join("");

  const objectOptionsHtml = Object.values(OBJECT_PRESETS)
    .map((o) => {
      const massLabel =
        o.mass === null ? "" : o.mass < 0.1 ? ` (${(o.mass * 1000).toFixed(1)} g)` : ` (${o.mass} kg)`;
      const selected = (envState?.objectPreset ?? "custom") === o.id ? "selected" : "";
      return `<option value="${o.id}" ${selected}>${o.label}${massLabel}</option>`;
    })
    .join("");

  const airDragChecked = envState?.airDrag ? "checked" : "";
  const showGhostChecked = envState?.showGhost ? "checked" : "";
  const ghostMode = envState?.ghostMode ?? "vacuum";
  const windVal = Number(envState?.windX ?? 0);

  controlsEl.innerHTML = `
    <div class="controls-header-actions">
      <button id="challengeBtn" class="btn btn-sm btn-accent" type="button">Try Challenge</button>
      <button id="nextChallengeBtn" class="btn btn-sm btn-ghost hidden" type="button">New Challenge</button>
      <button id="spawnBtn" class="btn btn-sm btn-ghost" type="button">+ Add Ball</button>
      <button id="randomizeBtn" class="btn btn-sm btn-ghost" type="button">Randomize</button>
      <button id="undoBtn" class="btn btn-sm btn-ghost" type="button" title="Undo last change (Ctrl+Z)" disabled>Undo</button>
      <button id="clearExtraBtn" class="btn btn-sm btn-danger hidden" type="button">1 Ball Only</button>
    </div>
    <div id="envPanel" class="env-panel">
      <div class="env-row">
        <div class="planet-pills" role="group" aria-label="Environment preset">
          ${planetPillsHtml}
        </div>
        <div class="env-obj-group">
          <select id="objectPresetSelect" class="env-select" aria-label="Object preset">
            ${objectOptionsHtml}
          </select>
          <button id="applyPresetAllBtn" class="btn btn-sm btn-ghost hidden" type="button" title="Apply selected ball preset to all balls">Apply All</button>
        </div>
      </div>
      <div class="env-row env-drag-row">
        <label class="env-check">
          <input type="checkbox" id="airDragToggle" ${airDragChecked} />
          <span>Air Resistance</span>
        </label>
        <div id="ghostToggleWrap" class="env-ghost-group">
          <label class="env-check">
            <input type="checkbox" id="showGhostToggle" ${showGhostChecked} />
            <span>Ghost</span>
          </label>
          <select id="ghostModeSelect" class="env-select env-select-sm ${envState?.showGhost ? "" : "hidden"}" aria-label="Ghost comparison mode">
            <option value="vacuum" ${ghostMode === "vacuum" ? "selected" : ""}>Ideal (Vacuum)</option>
            <option value="earth" ${ghostMode === "earth" ? "selected" : ""}>Earth (9.8 m/s²)</option>
            <option value="previous" ${ghostMode === "previous" ? "selected" : ""}>Previous Run</option>
          </select>
        </div>
        <span id="envMetaTag" class="env-meta-tag"></span>
      </div>
      <div id="windControlWrap" class="env-wind-wrap ${envState?.airDrag ? "" : "hidden"}">
        <div class="slider-header">
          <label for="windX">Wind Vx</label>
          <div class="num-unit-wrap">
            <input type="number" class="num-input" id="windX_num" value="${windVal}" min="-20" max="20" step="0.5" aria-label="Wind Vx value" />
            <span class="unit-tag">m/s</span>
          </div>
        </div>
        <input type="range" id="windX" value="${windVal}" min="-20" max="20" step="0.5" />
      </div>
    </div>
    <div id="ballSelector" class="ball-selector hidden"></div>
    <div class="sliders-list">${fieldsHtml}</div>
  `;

  document.getElementById("spawnBtn")?.addEventListener("click", handlers.onAddBall);
  document.getElementById("randomizeBtn")?.addEventListener("click", handlers.onRandomize);
  document.getElementById("undoBtn")?.addEventListener("click", handlers.onUndo);
  document.getElementById("clearExtraBtn")?.addEventListener("click", handlers.onResetSingleBall);
  document.getElementById("challengeBtn")?.addEventListener("click", handlers.onLoadChallenge);
  document.getElementById("nextChallengeBtn")?.addEventListener("click", handlers.onNextChallenge);

  controlsEl.querySelectorAll(".env-pill").forEach((btn) => {
    btn.addEventListener("click", () => handlers.onSelectPlanet?.(btn.dataset.planet));
  });

  document.getElementById("objectPresetSelect")?.addEventListener("change", (e) => {
    handlers.onSelectObjectPreset?.(e.target.value);
  });

  document.getElementById("applyPresetAllBtn")?.addEventListener("click", () => {
    handlers.onApplyPresetAll?.();
  });

  document.getElementById("airDragToggle")?.addEventListener("change", (e) => {
    handlers.onEnvChange?.({ airDrag: e.target.checked });
  });

  document.getElementById("showGhostToggle")?.addEventListener("change", (e) => {
    handlers.onEnvChange?.({ showGhost: e.target.checked });
  });

  document.getElementById("ghostModeSelect")?.addEventListener("change", (e) => {
    handlers.onEnvChange?.({ ghostMode: e.target.value });
  });

  const windRange = document.getElementById("windX");
  const windNum = document.getElementById("windX_num");
  windRange?.addEventListener("input", () => {
    if (windNum) windNum.value = windRange.value;
    handlers.onEnvChange?.({ windX: parseFloat(windRange.value) || 0 });
  });
  const syncWindBox = () => {
    const parsed = parseFloat(windNum.value);
    const clamped = Number.isFinite(parsed) ? Math.max(-20, Math.min(20, parsed)) : 0;
    windNum.value = String(clamped);
    if (windRange) windRange.value = String(clamped);
    handlers.onEnvChange?.({ windX: clamped });
  };
  windNum?.addEventListener("input", () => {
    const parsed = parseFloat(windNum.value);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(-20, Math.min(20, parsed));
      if (windRange) windRange.value = String(clamped);
      handlers.onEnvChange?.({ windX: clamped });
    }
  });
  windNum?.addEventListener("change", syncWindBox);
  windNum?.addEventListener("blur", syncWindBox);

  for (const f of cfg.fields) {
    const rangeEl = document.getElementById(f.id);
    const numEl = document.getElementById(`${f.id}_num`);
    if (!rangeEl) continue;

    if (f.type === "checkbox") {
      rangeEl.addEventListener("change", () => handlers.onParamChange?.(f.id));
      continue;
    }

    rangeEl.addEventListener("input", () => {
      if (numEl) numEl.value = rangeEl.value;
      handlers.onParamChange?.(f.id);
    });

    numEl?.addEventListener("input", () => {
      const parsed = parseFloat(numEl.value);
      if (Number.isFinite(parsed)) {
        const clamped = Math.max(f.min, Math.min(f.max, parsed));
        rangeEl.value = String(clamped);
        handlers.onParamChange?.(f.id);
      }
    });

    const clampNumberBox = () => {
      const parsed = parseFloat(numEl.value);
      const clamped = Number.isFinite(parsed)
        ? Math.max(f.min, Math.min(f.max, parsed))
        : parseFloat(rangeEl.value);
      numEl.value = String(clamped);
      rangeEl.value = String(clamped);
      handlers.onParamChange?.(f.id);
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

const PRESET_BADGE_INFO = {
  bowling: { short: "Bowling", dot: "#334155", border: "#64748b" },
  basketball: { short: "Basketball", dot: "#ea580c", border: "#9a3412" },
  tennis: { short: "Tennis", dot: "#84cc16", border: "#4d7c0f" },
  pingpong: { short: "Ping-Pong", dot: "#f8fafc", border: "#64748b" }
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
      const presetInfo = PRESET_BADGE_INFO[obj.objectPreset] ?? null;
      const color = presetInfo?.dot ?? obj.customPalette?.fill ?? defaultColor;
      const dotBorder = presetInfo ? `border:1px solid ${presetInfo.border};` : "";
      const num = obj.ballNum ?? idx + 1;
      const label = presetInfo ? `#${num} ${presetInfo.short}` : `Ball ${num}`;
      return `
        <button type="button" class="ball-pill ${idx === selectedIdx ? "active" : ""}" data-ball-idx="${idx}" ${disabled ? "disabled" : ""}>
          <span class="ball-dot" style="background:${color};${dotBorder}"></span>
          <span>${label}</span>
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
  const presetSig = objects.map((o) => o.objectPreset ?? "custom").join(",");

  // Rebuild DOM only when ball count, active selection, or presets change; otherwise update text in place
  const needsRebuild =
    bar.childElementCount !== objects.length ||
    Number(bar.dataset.selectedIdx) !== selectedIdx ||
    bar.dataset.lesson !== lesson ||
    bar.dataset.presetSig !== presetSig;

  if (needsRebuild) {
    bar.dataset.selectedIdx = String(selectedIdx);
    bar.dataset.lesson = String(lesson);
    bar.dataset.presetSig = presetSig;
    bar.innerHTML = objects
      .map((obj, idx) => {
        const presetInfo = PRESET_BADGE_INFO[obj.objectPreset] ?? null;
        const color = presetInfo?.dot ?? obj.customPalette?.fill ?? defaultColor;
        const dotBorder = presetInfo ? `border:1px solid ${presetInfo.border};` : "";
        const num = obj.ballNum ?? idx + 1;
        const heading = presetInfo ? `#${num} ${presetInfo.short}` : `#${num}`;
        return `
          <button type="button" class="mini-ball-stat ${idx === selectedIdx ? "active" : ""}" data-stat-idx="${idx}">
            <span class="ball-dot" style="background:${color};${dotBorder}"></span>
            <strong>${heading}</strong>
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

export function readLessonParams(lesson, envState = null) {
  const cfg = LESSON_CONFIG[lesson];
  const params = {};
  if (!cfg) return params;

  for (const f of cfg.fields) {
    const el = document.getElementById(f.id);
    const numEl = document.getElementById(`${f.id}_num`);
    if (!el) continue;
    if (f.type === "checkbox") {
      params[f.id] = el.checked;
    } else {
      const numVal = numEl ? parseFloat(numEl.value) : NaN;
      params[f.id] = Number.isFinite(numVal) ? numVal : parseFloat(el.value);
    }
  }

  if (envState) {
    params.airDrag = Boolean(envState.airDrag);
    params.airDensity = Number(envState.airDensity ?? 1.225);
    params.windX = Number(envState.windX ?? 0);
    params.objectPreset = envState.objectPreset ?? "custom";
    params.physRadius = Number(envState.physRadius ?? 0.1);
    params.dragCoeff = Number(envState.dragCoeff ?? 0.47);
    if (params.mass === undefined && envState.massOverride !== null && envState.massOverride !== undefined) {
      params.mass = envState.massOverride;
    }
    if (params.gravity === undefined && lesson === "kinematics") {
      params.gravity = Math.max(0.1, Math.abs(Number(params.accelY ?? 9.8)));
    }
  }

  return params;
}

export function getGhostModeAvailability(envState, currentGravity = 9.8) {
  const isEarthGravity = Math.abs(Number(currentGravity ?? 9.8) - ENVIRONMENT_PRESETS.earth.gravity) < 0.05;
  const isEarthEnv = envState.planet === "earth" && isEarthGravity;
  const hasActiveDrag = Boolean(envState.airDrag) && Number(envState.airDensity ?? 0) > 0;

  const vacuumValid = hasActiveDrag;
  const earthValid = !isEarthEnv;
  const previousValid = true;

  const preferred = vacuumValid ? "vacuum" : earthValid ? "earth" : "previous";
  return { vacuumValid, earthValid, previousValid, preferred };
}

export function syncEnvControls(envState, activeBall, hasChallenge, disabled, objectCount = 1) {
  const envPanel = document.getElementById("envPanel");
  if (envPanel) envPanel.classList.toggle("hidden", hasChallenge);

  document.querySelectorAll("#envPanel .env-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.planet === envState.planet);
    btn.disabled = disabled;
  });

  const objSelect = document.getElementById("objectPresetSelect");
  if (objSelect) {
    objSelect.value = envState.objectPreset ?? "custom";
    objSelect.disabled = disabled;
  }

  const applyAllBtn = document.getElementById("applyPresetAllBtn");
  if (applyAllBtn) {
    applyAllBtn.classList.toggle("hidden", hasChallenge || objectCount <= 1);
    applyAllBtn.disabled = disabled;
  }

  const dragToggle = document.getElementById("airDragToggle");
  if (dragToggle) {
    dragToggle.checked = Boolean(envState.airDrag);
    dragToggle.disabled = disabled;
  }

  const ghostWrap = document.getElementById("ghostToggleWrap");
  const ghostToggle = document.getElementById("showGhostToggle");
  const ghostModeSel = document.getElementById("ghostModeSelect");
  const showDragExtras = Boolean(envState.airDrag);
  if (ghostWrap) ghostWrap.classList.toggle("hidden", hasChallenge);
  if (ghostToggle) {
    ghostToggle.checked = Boolean(envState.showGhost);
    ghostToggle.disabled = hasChallenge;
  }
  if (ghostModeSel) {
    const curG = activeBall?.gravity ?? ENVIRONMENT_PRESETS[envState.planet]?.gravity ?? 9.8;
    const avail = getGhostModeAvailability(envState, curG);
    const vacOpt = ghostModeSel.querySelector('option[value="vacuum"]');
    const earthOpt = ghostModeSel.querySelector('option[value="earth"]');
    if (vacOpt) {
      vacOpt.disabled = !avail.vacuumValid;
      vacOpt.textContent = avail.vacuumValid ? "Ideal (Vacuum)" : "Ideal (No Air Drag)";
    }
    if (earthOpt) {
      earthOpt.disabled = !avail.earthValid;
      earthOpt.textContent = avail.earthValid
        ? (envState.airDrag ? "Earth Air (9.8 m/s²)" : "Earth (9.8 m/s²)")
        : "Earth (Current)";
    }
    ghostModeSel.value = envState.ghostMode ?? avail.preferred;
    ghostModeSel.classList.toggle("hidden", hasChallenge || !envState.showGhost);
    ghostModeSel.disabled = hasChallenge || !envState.showGhost;
  }

  const windWrap = document.getElementById("windControlWrap");
  const windRange = document.getElementById("windX");
  const windNum = document.getElementById("windX_num");
  if (windWrap) windWrap.classList.toggle("hidden", !showDragExtras || envState.airDensity <= 0);
  if (windRange) {
    windRange.value = String(envState.windX ?? 0);
    windRange.disabled = disabled;
  }
  if (windNum) {
    windNum.value = String(envState.windX ?? 0);
    windNum.disabled = disabled;
  }

  const metaEl = document.getElementById("envMetaTag");
  if (metaEl) {
    if (!envState.airDrag) {
      metaEl.textContent = envState.airDensity <= 0 ? "Vacuum (0 kg/m³)" : `ρ = ${envState.airDensity} kg/m³`;
    } else if (envState.airDensity <= 0) {
      metaEl.textContent = "Vacuum (No Drag)";
    } else {
      const vt = activeBall ? computeTerminalVelocity(activeBall) : Infinity;
      const vtTxt = Number.isFinite(vt) ? `vt = ${vt.toFixed(1)} m/s` : "vt = ∞";
      metaEl.textContent = `ρ = ${envState.airDensity} kg/m³ · ${vtTxt}`;
    }
  }
}

export function updateDragDeltaBar(realObj, ghostObj, lesson, envState, hasChallenge, hasPrevRun = false) {
  const bar = document.getElementById("dragDeltaBar");
  if (!bar) return;

  const showBar = !hasChallenge && realObj && (envState?.airDrag || envState?.showGhost);
  if (!showBar) {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }

  bar.classList.remove("hidden");
  const tReal = computeTelemetry(realObj);
  const mode = envState.ghostMode ?? "vacuum";
  const fdStr = tReal.dragForce < 0.01 && tReal.dragForce > 0
    ? tReal.dragForce.toFixed(4)
    : tReal.dragForce.toFixed(2);
  const vtStr = Number.isFinite(tReal.terminalVel) ? `${tReal.terminalVel.toFixed(1)} m/s` : "∞";

  const dragChips = envState.airDrag
    ? envState.airDensity <= 0
      ? `<span>Air Drag: <strong>0.00 N (Vacuum)</strong></span>`
      : `<span>Drag Fd: <strong>${fdStr} N</strong></span><span>Terminal vt: <strong>${vtStr}</strong></span>`
    : "";

  if (envState.showGhost && mode === "previous" && !hasPrevRun) {
    bar.innerHTML = `
      <span class="drag-delta-title">Compare: Previous Run</span>
      <span>Run once to record a baseline, then adjust controls and press Play to compare.</span>
      ${dragChips}
    `;
    return;
  }

  if (envState.showGhost && ghostObj) {
    const tGhost = computeTelemetry(ghostObj);
    const dx = tReal.x - tGhost.x;
    const dh = tReal.height - tGhost.height;
    const fmtSigned = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)} m`;
    const title =
      mode === "earth"
        ? "Current vs. Earth (9.8 m/s²)"
        : mode === "previous"
          ? "Current vs. Previous Run"
          : "Real vs. Ideal (Vacuum)";
    const primaryDelta =
      lesson === "freefall" || lesson === "workEnergy"
        ? `<span>Height Δh: <strong>${fmtSigned(dh)}</strong></span><span>Range Δx: <strong>${fmtSigned(dx)}</strong></span>`
        : `<span>Range Δx: <strong>${fmtSigned(dx)}</strong></span><span>Height Δh: <strong>${fmtSigned(dh)}</strong></span>`;

    bar.innerHTML = `
      <span class="drag-delta-title">${title}</span>
      ${primaryDelta}
      ${dragChips}
    `;
    return;
  }

  if (envState.airDrag) {
    if (envState.airDensity <= 0) {
      bar.innerHTML = `
        <span class="drag-delta-title">Vacuum Environment</span>
        <span>ρ = <strong>0.000 kg/m³</strong></span>
        <span>Air Drag: <strong>0.00 N</strong> (matches ideal textbook motion)</span>
      `;
    } else {
      bar.innerHTML = `
        <span class="drag-delta-title">Air Drag Active</span>
        ${dragChips}
      `;
    }
    return;
  }

  bar.classList.add("hidden");
  bar.innerHTML = "";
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

export function syncAuthUI(user, configured) {
  const btn = document.getElementById("authBtn");
  const label = document.getElementById("authBtnLabel");
  if (!btn) return;
  btn.classList.toggle("hidden", !configured);
  if (user) {
    btn.dataset.signedIn = "1";
    btn.classList.remove("btn-primary");
    btn.classList.add("btn-danger");
    btn.title = `Signed in as ${user.email || "user"} (click to sign out)`;
    if (label) label.textContent = "Sign Out";
  } else {
    btn.dataset.signedIn = "0";
    btn.classList.remove("btn-danger");
    btn.classList.add("btn-primary");
    btn.title = "Sign in to save experiments to cloud";
    if (label) label.textContent = "Sign In";
  }
}

export function syncMlStatusUI({
  online,
  modelLoaded,
  mlCompare,
  hasChallenge,
  isRunning,
  hasSelectedSavedScene = false,
  isChecking = false,
  statusError = "",
  supabaseConfigured = false,
  authUser = null,
  isLocalBackend = false
}) {
  const chip = document.getElementById("mlStatusChip");
  const textEl = document.getElementById("mlStatusText");
  const toggle = document.getElementById("mlCompareToggle");
  const wrap = document.getElementById("mlCompareWrap");
  const saveBtn = document.getElementById("saveSceneBtn");
  const deleteBtn = document.getElementById("deleteSceneBtn");

  const ready = Boolean(online && modelLoaded);
  if (chip) {
    // Only show status chip when offline so the bar stays clean when connected
    chip.classList.toggle("hidden", ready);
    chip.classList.toggle("online", ready);
    chip.classList.toggle("offline", !ready);
    chip.disabled = isChecking;
    chip.title = isChecking
      ? "Connecting to ML backend..."
      : statusError
        ? `ML backend offline (${statusError}). Click to retry`
        : "ML backend offline. Click to reconnect";
  }
  if (textEl) {
    textEl.textContent = isChecking ? "Connecting..." : "Model Offline · Retry";
  }
  if (wrap) {
    wrap.classList.toggle("hidden", !ready);
  }
  if (toggle) {
    toggle.checked = ready && Boolean(mlCompare);
    toggle.disabled = !ready || hasChallenge || isRunning;
  }
  const canUseLocalScenes = Boolean(online && isLocalBackend);
  const canSave = Boolean(authUser || supabaseConfigured || canUseLocalScenes);
  if (saveBtn) {
    saveBtn.classList.toggle("hidden", !canSave);
    if (authUser) {
      saveBtn.title = "Save experiment to your cloud library";
    } else if (canUseLocalScenes) {
      saveBtn.title = "Save current experiment to local backend";
    } else if (supabaseConfigured) {
      saveBtn.title = "Sign in to save experiments to cloud";
    }
  }
  if (deleteBtn) {
    deleteBtn.classList.toggle("hidden", !hasSelectedSavedScene || (!authUser && !canUseLocalScenes));
  }
}

export function renderSavedScenesDropdown(scenes, groupLabel = "Saved Scenes") {
  const group = document.getElementById("savedScenesGroup");
  if (!group) return;
  group.label = groupLabel;
  if (!scenes || scenes.length === 0) {
    group.classList.add("hidden");
    group.innerHTML = "";
    return;
  }
  group.classList.remove("hidden");
  group.innerHTML = scenes
    .map((s) => `<option value="scene:${s.id}">${s.name} (${LESSON_CONFIG[s.lesson]?.title ?? s.lesson})</option>`)
    .join("");
}

function formatFriendlyOodReasons(reasons, withBounds = false) {
  if (!reasons || reasons.length === 0) return "";
  const niceNames = {
    initHeight: "Drop Height",
    initY: "Start Height",
    initVel: "Initial Vy",
    initVelX: "Launch Vx",
    initVelY: "Launch Vy",
    gravity: "Gravity",
    accelX: "Accel X",
    accelY: "Accel Y",
    restitution: "Restitution",
    friction: "Friction",
    mass: "Mass",
    force: "Applied Force",
    angle: "Force Angle",
    airDensity: "Air Density",
    windX: "Wind Vx"
  };
  return reasons
    .map((r) => {
      if (r.startsWith("zero-gravity")) return "Zero-gravity mode";
      const m = r.match(/^([a-zA-Z]+)=([^\s]+)\s+([^\s]+)\s+outside\s+\[([^,]+),\s*([^\]]+)\]$/);
      if (!m) return r;
      const [, key, val, unit, lo, hi] = m;
      const label = niceNames[key] ?? key;
      const unitStr = unit ? ` ${unit}` : "";
      return withBounds
        ? `${label} ${val}${unitStr} (typical: ${lo} to ${hi}${unitStr})`
        : `${label} ${val}${unitStr}`;
    })
    .join(", ");
}

function formatChosenParams(chosenParams) {
  if (!chosenParams) return "";
  const nice = {
    restitution: "Restitution",
    initVelX: "Launch Vx",
    friction: "Friction",
    force: "Force",
    angle: "Angle"
  };
  const units = {
    restitution: "",
    initVelX: " m/s",
    friction: "",
    force: " N",
    angle: "°"
  };
  return Object.entries(chosenParams)
    .map(([k, v]) => `${nice[k] ?? k} = ${v}${units[k] ?? ""}`)
    .join(", ");
}

export function updatePredictionCard({
  predictMode,
  prediction,
  evaluation,
  mlCompare = false,
  mlPrediction = null,
  mlEvaluation = null,
  mlOnline = false,
  challenge,
  challengeResult,
  challengeModelSolution = null,
  challengeModelResult = null,
  isFinished,
  isStarted,
  solvedCount = 0,
  challengeStreak = 0,
  bestStreak = 0,
  duelWins = 0,
  duelLosses = 0
}) {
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
    cardTitle.textContent = challenge ? "Challenge Arena" : "Prediction & Score";
  }

  if (clearPinBtn) {
    clearPinBtn.classList.toggle("hidden", !prediction || isStarted || Boolean(challenge));
  }

  if (statusEl) {
    if (challenge) {
      if (isFinished && challengeResult) {
        statusEl.textContent = challengeResult.detailText;
      } else if (mlOnline) {
        statusEl.textContent = "Tune the highlighted control and press Play to duel the Model for the target!";
      } else {
        statusEl.textContent = "Adjust the green-highlighted control above, then press Play to test!";
      }
    } else if (isFinished) {
      statusEl.textContent = "Run finished! Move a slider, drop a new pin, or click Play Again.";
    } else if (!predictMode && !mlCompare) {
      statusEl.textContent = "Predict Mode is OFF. Turn it on to guess the outcome before pressing Play.";
    } else if (!prediction && mlCompare && mlPrediction) {
      statusEl.textContent = "Model guess is on the canvas. Click to drop your own pin and see who gets closer!";
    } else if (!prediction) {
      statusEl.textContent = "Click anywhere on the canvas to drop your prediction pin (optional).";
    } else {
      statusEl.textContent = `Pin placed at (${prediction.x.toFixed(2)} m, ${prediction.y.toFixed(2)} m). Press Play!`;
    }
  }

  if (resultEl) {
    const showMlPreview = !challenge && mlCompare && mlPrediction;
    if (!challenge && !evaluation && !challengeResult && !mlEvaluation && !showMlPreview) {
      resultEl.classList.add("hidden");
      resultEl.innerHTML = "";
    } else {
      const parts = [];

      if (challenge) {
        const showDuelStat = mlOnline || duelWins + duelLosses > 0;
        parts.push(`
          <div class="challenge-stats-strip">
            <span class="stat-pill">Solved <strong>${solvedCount}</strong></span>
            <span class="stat-pill">Streak <strong>${challengeStreak}</strong>${bestStreak > 0 ? ` (Best ${bestStreak})` : ""}</span>
            ${showDuelStat ? `<span class="stat-pill">vs. Model <strong>${duelWins}–${duelLosses}</strong></span>` : ""}
          </div>
        `);
      }

      if (evaluation && !challenge) {
        const badgeClass = evaluation.accuracy >= 85 ? "badge-good" : evaluation.accuracy >= 60 ? "badge-mid" : "badge-low";
        parts.push(`
          <div class="eval-row">
            <span class="badge ${badgeClass}">You: ${evaluation.accuracy.toFixed(1)}% Accuracy</span>
            <span>${evaluation.metricLabel}: actual (${evaluation.actualX.toFixed(2)} m, ${evaluation.actualY.toFixed(2)} m) · off by <strong>${evaluation.errorMeters.toFixed(2)} m</strong></span>
          </div>
        `);
      }

      if (!challenge && mlCompare && mlPrediction) {
        const detailedOod = !mlPrediction.inDistribution ? formatFriendlyOodReasons(mlPrediction.oodReasons, true) : "";
        const shortOod = !mlPrediction.inDistribution ? formatFriendlyOodReasons(mlPrediction.oodReasons, false) : "";
        const distBadge = mlPrediction.inDistribution
          ? `<span class="badge badge-good" title="Inputs are within the model's normal physics range">High Confidence</span>`
          : `<span class="badge badge-mid" title="${detailedOod || "Inputs are beyond typical values, so the model estimate may drift"}">Extreme Input</span>`;
        const oodHtml = shortOod
          ? `<span class="ml-ood-note" title="${detailedOod}">Model estimate may drift (${shortOod})</span>`
          : "";
        const typicalErr = `Typical error: ±${mlPrediction.modelMaeMeters.toFixed(2)} m`;

        if (mlEvaluation) {
          const mlClass = mlEvaluation.accuracy >= 85 ? "badge-good" : mlEvaluation.accuracy >= 60 ? "badge-mid" : "badge-low";
          let duelTag = "";
          if (evaluation) {
            const diff = mlEvaluation.errorMeters - evaluation.errorMeters;
            if (Math.abs(diff) < 0.05) duelTag = `<span class="badge badge-mid">Tie!</span>`;
            else if (diff > 0) duelTag = `<span class="badge badge-good">You were closer!</span>`;
            else duelTag = `<span class="badge badge-low">Model was closer</span>`;
          }
          parts.push(`
            <div class="eval-row">
              <div class="ml-badge-row">
                <span class="badge ${mlClass}">Model: ${mlEvaluation.accuracy.toFixed(1)}% Accuracy</span>
                ${distBadge}
                ${duelTag}
              </div>
              <span>Model guessed (${mlPrediction.predictedX.toFixed(2)} m, ${mlPrediction.predictedY.toFixed(2)} m) · off by <strong>${mlEvaluation.errorMeters.toFixed(2)} m</strong> <span class="muted" title="Average validation error (MAE) on held-out test runs">(${typicalErr})</span></span>
              ${oodHtml}
            </div>
          `);
        } else {
          parts.push(`
            <div class="eval-row">
              <div class="ml-badge-row">
                ${distBadge}
                <span class="muted" title="Average validation error (MAE) on held-out test runs">${typicalErr}</span>
              </div>
              <span>Model guesses ${mlPrediction.metricLabel}: <strong>(${mlPrediction.predictedX.toFixed(2)} m, ${mlPrediction.predictedY.toFixed(2)} m)</strong></span>
              ${oodHtml}
            </div>
          `);
        }
      }

      if (challengeResult) {
        const cBadge = challengeResult.bullseye
          ? "badge-bullseye"
          : challengeResult.passed
            ? "badge-good"
            : "badge-low";
        const cText = challengeResult.bullseye
          ? "BULLSEYE! Direct Hit"
          : challengeResult.passed
            ? "CHALLENGE PASSED!"
            : challengeResult.hintText;

        let duelBadgeHtml = "";
        let modelDetailHtml = "";
        if (challengeModelResult && challengeModelSolution) {
          const diff = challengeModelResult.dist - challengeResult.dist;
          if (Math.abs(diff) < 0.05) duelBadgeHtml = `<span class="badge badge-mid">Tie vs. Model</span>`;
          else if (diff > 0) duelBadgeHtml = `<span class="badge badge-good">You beat the Model!</span>`;
          else duelBadgeHtml = `<span class="badge badge-low">Model was closer</span>`;

          const pickedTxt = formatChosenParams(challengeModelSolution.chosenParams);
          modelDetailHtml = `<span>Model picked <strong>${pickedTxt}</strong> → ${challengeModelResult.shortVal} (off by <strong>${challengeModelResult.dist.toFixed(2)} m</strong> vs. your <strong>${challengeResult.dist.toFixed(2)} m</strong>)</span>`;
        }

        parts.push(`
          <div class="eval-row">
            <div class="ml-badge-row">
              <span class="badge ${cBadge}">${cText}</span>
              ${duelBadgeHtml}
            </div>
            ${modelDetailHtml}
          </div>
        `);
      }

      resultEl.innerHTML = parts.join("");
      resultEl.classList.remove("hidden");
    }
  }
}

export function syncActionButtons({ hasLesson, hasObjects, objectCount = 0, isStarted, isPaused, isFinished, isReplaying, hasFrames, hasChallenge, canUndo = false }) {
  const startBtn = document.getElementById("startBtn");
  const finishBtn = document.getElementById("finishBtn");
  const replayBtn = document.getElementById("replayBtn");
  const resetBtn = document.getElementById("resetBtn");
  const spawnBtn = document.getElementById("spawnBtn");
  const randomizeBtn = document.getElementById("randomizeBtn");
  const undoBtn = document.getElementById("undoBtn");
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
  if (undoBtn) {
    undoBtn.classList.toggle("hidden", hasChallenge);
    undoBtn.disabled = !hasLesson || runningOrReplaying || !canUndo;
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

  document.querySelectorAll("#controls input:not(#showGhostToggle), #controls select:not(#ghostModeSelect)").forEach((input) => {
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

  const trackWrapEl = document.getElementById("replayTrackWrap");
  if (trackWrapEl) {
    trackWrapEl.classList.toggle("hidden", !hasFrames || (isStarted && !isFinished));
  }

  const keyframesEl = document.getElementById("replayKeyframes");
  if (keyframesEl) {
    keyframesEl.classList.toggle("hidden", !hasFrames || (isStarted && !isFinished));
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

export function renderEquationsPanel(lesson, activeEqId, onSelectEquation, airDrag = false) {
  const listEl = document.getElementById("equationList");
  if (!listEl) return;

  lastRenderedLatex = "";
  const eqs = getEquationsForLesson(lesson, airDrag);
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

export function updateEquationPanel(lesson, activeEqId, params, obj, simTime, showGuide, { isChallenge = false, isFinished = false, airDrag = false } = {}) {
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

  const eqs = getEquationsForLesson(lesson, airDrag && !isChallenge);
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
  const idealSuffix = airDrag && active.id !== "air-drag" ? " (Ideal Vacuum Benchmark)" : "";
  const key = `${res.substitutedLatex || res.substituted}|${res.result || ""}|${idealSuffix}`;
  if (readoutEl && key !== lastRenderedLatex) {
    lastRenderedLatex = key;
    readoutEl.classList.remove("is-reference");
    const { metaEl, exprEl, resultEl } = ensureReadoutLayout(readoutEl);
    metaEl.textContent = `Live Computation: ${active.name}${idealSuffix}`;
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

let lastKeyframeSignature = "";

/**
 * Extracts chronological keyframe markers (Start, Peak/Bounce Peak, Impact, Stop/End)
 * for the selected ball from recorded simulation snapshots.
 */
export function extractKeyframes(frames, ballIndex = 0) {
  if (!Array.isArray(frames) || frames.length < 2) return [];

  const getBall = (frame) => frame?.objects?.[ballIndex] ?? frame?.objects?.[0] ?? null;
  const getHeight = (obj) => (obj ? Math.max(0, (obj.y ?? 0) - (obj.radius ?? 0)) : 0);
  const getSpeed = (obj) => (obj ? Math.hypot(obj.vx ?? 0, obj.vy ?? 0) : 0);

  const firstObj = getBall(frames[0]);
  const startHeight = getHeight(firstObj);

  let impactIdx = -1;
  let globalPeakIdx = -1;
  let globalPeakHeight = startHeight;
  let stopIdx = -1;
  let hasMoved = getSpeed(firstObj) > 0.05;

  for (let i = 1; i < frames.length; i++) {
    const obj = getBall(frames[i]);
    if (!obj) continue;

    const h = getHeight(obj);
    const speed = getSpeed(obj);
    if (speed > 0.05) hasMoved = true;

    if (h > globalPeakHeight) {
      globalPeakHeight = h;
      globalPeakIdx = i;
    }

    if (impactIdx === -1 && obj.firstImpactTime !== null && obj.firstImpactTime !== undefined) {
      impactIdx = i;
    }

    if (stopIdx === -1) {
      const settledOnGround = Boolean(obj.restingOnGround) && speed <= 0.03;
      const horizontalHalt = hasMoved && h <= 0.02 && speed <= 0.02;
      if (settledOnGround || horizontalHalt) {
        stopIdx = i;
      }
    }
  }

  let peakEvent = null;
  if (globalPeakIdx > 0 && globalPeakHeight > startHeight + 0.05) {
    peakEvent = { id: "peak", label: "Peak", frameIndex: globalPeakIdx };
  } else if (impactIdx > 0) {
    let bouncePeakIdx = -1;
    let bouncePeakHeight = 0.05;
    for (let i = impactIdx + 1; i < frames.length; i++) {
      const h = getHeight(getBall(frames[i]));
      if (h > bouncePeakHeight) {
        bouncePeakHeight = h;
        bouncePeakIdx = i;
      }
    }
    if (bouncePeakIdx > impactIdx) {
      peakEvent = { id: "bounce-peak", label: "Bounce Peak", frameIndex: bouncePeakIdx };
    }
  }

  const rawEvents = [{ id: "start", label: "Start", frameIndex: 0 }];
  if (impactIdx > 0) rawEvents.push({ id: "impact", label: "Impact", frameIndex: impactIdx });
  if (peakEvent) rawEvents.push(peakEvent);

  const endIdx = frames.length - 1;
  if (stopIdx > 0) {
    rawEvents.push({ id: "stop", label: "Stop", frameIndex: stopIdx });
  } else if (endIdx > 0) {
    rawEvents.push({ id: "end", label: "End", frameIndex: endIdx });
  }

  rawEvents.sort((a, b) => a.frameIndex - b.frameIndex);

  const deduped = [];
  const seenFrames = new Set();
  for (const ev of rawEvents) {
    if (seenFrames.has(ev.frameIndex)) continue;
    seenFrames.add(ev.frameIndex);
    deduped.push({
      id: ev.id,
      label: ev.label,
      frameIndex: ev.frameIndex,
      timeSec: (frames[ev.frameIndex]?.time ?? 0) / 1000
    });
  }
  return deduped;
}

export function renderReplayKeyframes(keyframes, activeFrameIdx, visible, onJumpFrame, totalFrames = 0) {
  const container = document.getElementById("replayKeyframes");
  const marksEl = document.getElementById("replayTrackMarks");
  const wrapEl = document.getElementById("replayTrackWrap");
  if (!container) return;

  if (!visible || !keyframes || keyframes.length === 0) {
    container.classList.add("hidden");
    if (wrapEl) wrapEl.classList.add("hidden");
    if (lastKeyframeSignature !== "") {
      lastKeyframeSignature = "";
      container.innerHTML = "";
      if (marksEl) marksEl.innerHTML = "";
    }
    return;
  }

  container.classList.remove("hidden");
  if (wrapEl) wrapEl.classList.remove("hidden");

  const inferredMax = keyframes[keyframes.length - 1]?.frameIndex ?? 0;
  const frameCount = totalFrames > 1 ? totalFrames : inferredMax + 1;
  const denom = Math.max(1, frameCount - 1);

  const sig = `${frameCount}|` + keyframes.map((k) => `${k.id}:${k.frameIndex}:${k.timeSec.toFixed(2)}`).join("|");
  if (sig !== lastKeyframeSignature) {
    lastKeyframeSignature = sig;
    container.innerHTML = keyframes
      .map(
        (kf) => `
          <button type="button" class="keyframe-btn" data-kf-id="${kf.id}" data-kf-index="${kf.frameIndex}" title="Jump to ${kf.label} at ${kf.timeSec.toFixed(2)}s">
            <span class="kf-dot" aria-hidden="true"></span>
            <span>${kf.label}</span>
            <span class="kf-time">${kf.timeSec.toFixed(2)}s</span>
          </button>
        `
      )
      .join("");

    if (marksEl) {
      marksEl.innerHTML = keyframes
        .map((kf) => {
          const ratio = Math.min(1, Math.max(0, kf.frameIndex / denom));
          return `<span class="replay-mark" data-kf-id="${kf.id}" data-kf-index="${kf.frameIndex}" style="--kf-pos:${ratio.toFixed(4)}"></span>`;
        })
        .join("");
    }

    container.querySelectorAll(".keyframe-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.kfIndex, 10);
        if (!Number.isNaN(idx)) onJumpFrame(idx);
      });
    });
  }

  container.querySelectorAll(".keyframe-btn").forEach((btn) => {
    const idx = parseInt(btn.dataset.kfIndex, 10);
    btn.classList.toggle("active", idx === activeFrameIdx);
  });

  if (marksEl) {
    marksEl.querySelectorAll(".replay-mark").forEach((mark) => {
      const idx = parseInt(mark.dataset.kfIndex, 10);
      mark.classList.toggle("active", idx === activeFrameIdx);
    });
  }
}

let activeAppDialogCleanup = null;

function openAppDialog({
  kind = "alert",
  title = "Notice",
  message = "",
  label = "Name",
  defaultValue = "",
  placeholder = "",
  confirmText = "OK",
  cancelText = "Cancel",
  tone = "primary"
}) {
  const modal = document.getElementById("appModal");
  const titleEl = document.getElementById("appModalTitle");
  const msgEl = document.getElementById("appModalMessage");
  const inputWrap = document.getElementById("appModalInputWrap");
  const inputLabel = document.getElementById("appModalInputLabel");
  const inputEl = document.getElementById("appModalInput");
  const formEl = document.getElementById("appModalForm");
  const cancelBtn = document.getElementById("appModalCancelBtn");
  const closeBtn = document.getElementById("appModalCloseBtn");
  const confirmBtn = document.getElementById("appModalConfirmBtn");

  const fallbackVal = kind === "confirm" ? false : kind === "prompt" ? null : undefined;
  if (!modal || !formEl || !confirmBtn) return Promise.resolve(fallbackVal);

  if (activeAppDialogCleanup) {
    activeAppDialogCleanup(fallbackVal);
  }

  const isPrompt = kind === "prompt";
  const showCancel = kind === "confirm" || isPrompt;

  if (titleEl) titleEl.textContent = title;
  if (msgEl) {
    msgEl.textContent = message;
    msgEl.classList.toggle("hidden", !message);
  }
  if (inputWrap) inputWrap.classList.toggle("hidden", !isPrompt);
  if (inputLabel) inputLabel.textContent = label;
  if (inputEl) {
    inputEl.required = isPrompt;
    inputEl.value = isPrompt ? defaultValue : "";
    inputEl.placeholder = placeholder;
  }
  if (cancelBtn) {
    cancelBtn.textContent = cancelText;
    cancelBtn.classList.toggle("hidden", !showCancel);
    cancelBtn.classList.toggle("btn-danger", tone !== "danger");
    cancelBtn.classList.toggle("btn-muted", tone === "danger");
  }
  confirmBtn.textContent = confirmText;
  confirmBtn.classList.toggle("btn-danger", tone === "danger");
  confirmBtn.classList.toggle("btn-primary", tone !== "danger");

  return new Promise((resolve) => {
    let settled = false;

    const cleanup = (result) => {
      if (settled) return;
      settled = true;
      activeAppDialogCleanup = null;
      formEl.removeEventListener("submit", onSubmit);
      cancelBtn?.removeEventListener("click", onCancel);
      closeBtn?.removeEventListener("click", onCancel);
      modal.removeEventListener("click", onBackdrop);
      modal.removeEventListener("cancel", onNativeCancel);
      if (modal.open) modal.close();
      resolve(result);
    };

    const onSubmit = (e) => {
      e.preventDefault();
      if (isPrompt) {
        const val = (inputEl?.value || "").trim();
        if (!val) {
          inputEl?.focus();
          return;
        }
        cleanup(val);
      } else if (kind === "confirm") {
        cleanup(true);
      } else {
        cleanup(undefined);
      }
    };

    const onCancel = () => cleanup(fallbackVal);
    const onNativeCancel = (e) => {
      e.preventDefault();
      cleanup(fallbackVal);
    };
    const onBackdrop = (e) => {
      if (e.target === modal) cleanup(fallbackVal);
    };

    activeAppDialogCleanup = cleanup;
    formEl.addEventListener("submit", onSubmit);
    cancelBtn?.addEventListener("click", onCancel);
    closeBtn?.addEventListener("click", onCancel);
    modal.addEventListener("click", onBackdrop);
    modal.addEventListener("cancel", onNativeCancel);

    modal.showModal();
    if (isPrompt && inputEl) {
      inputEl.focus();
      inputEl.select();
    } else {
      confirmBtn.focus();
    }
  });
}

export function showAppAlert({ title = "Notice", message = "", okText = "OK", tone = "primary" } = {}) {
  return openAppDialog({ kind: "alert", title, message, confirmText: okText, tone });
}

export function showAppConfirm({
  title = "Confirm",
  message = "",
  confirmText = "Confirm",
  cancelText = "Cancel",
  tone = "primary"
} = {}) {
  return openAppDialog({ kind: "confirm", title, message, confirmText, cancelText, tone });
}

export function showAppPrompt({
  title = "Enter Name",
  message = "",
  label = "Name",
  defaultValue = "",
  placeholder = "",
  confirmText = "Save",
  cancelText = "Cancel"
} = {}) {
  return openAppDialog({
    kind: "prompt",
    title,
    message,
    label,
    defaultValue,
    placeholder,
    confirmText,
    cancelText
  });
}
