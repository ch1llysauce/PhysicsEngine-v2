import {
  FIXED_DT,
  PIXELS_PER_METER,
  createPhysicsObject,
  stepPhysics,
  computeTelemetry,
  evaluatePrediction
} from "./physics.js";
import {
  ORIGIN_X,
  GROUND_OFFSET_Y,
  worldToCanvas,
  canvasToWorld,
  beginWorldClip,
  endWorldClip,
  drawEnvironment,
  drawTrail,
  drawPhysicsObject,
  drawPredictionOverlay,
  drawEquationGuide,
  drawTelemetryChart
} from "./draw.js";
import {
  MAX_BALLS,
  LESSON_CONFIG,
  generateChallenge,
  renderLessonControls,
  readLessonParams,
  syncSliderInputs,
  extractParamsFromObject,
  renderBallSelector,
  updateMultiBallStats,
  updateTelemetryReadout,
  updatePredictionCard,
  syncActionButtons,
  renderEquationsPanel,
  updateEquationPanel
} from "./ui.js";
import { LESSON_EQUATIONS } from "./equations.js";

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const chartCanvas = document.getElementById("telemetryChart");

let cssWidth = 800;
let cssHeight = 400;

let currentLesson = null;
let objects = [];
let initialObjects = [];
let selectedBallIndex = 0;
let recordedFrames = [];

const EXTRA_BALL_PALETTES = [
  { hi: "#ea7a4d", fill: "#c2410c", stroke: "#9a3412", trail: "rgba(194, 65, 12, 0.32)" },
  { hi: "#2da69a", fill: "#0f766e", stroke: "#115e59", trail: "rgba(15, 118, 110, 0.32)" },
  { hi: "#d99b38", fill: "#b45309", stroke: "#92400e", trail: "rgba(180, 83, 9, 0.32)" },
  { hi: "#3b9d5e", fill: "#15803d", stroke: "#166534", trail: "rgba(21, 128, 61, 0.32)" },
  { hi: "#d86b6b", fill: "#b91c1c", stroke: "#991b1b", trail: "rgba(185, 28, 28, 0.32)" },
  { hi: "#7b8794", fill: "#475569", stroke: "#334155", trail: "rgba(71, 85, 105, 0.32)" },
  { hi: "#6097ff", fill: "#0f62fe", stroke: "#0043ce", trail: "rgba(15, 98, 254, 0.32)" },
  { hi: "#a8845a", fill: "#785735", stroke: "#5c4227", trail: "rgba(120, 87, 53, 0.32)" },
  { hi: "#5f85a6", fill: "#365a7a", stroke: "#28445c", trail: "rgba(54, 90, 122, 0.32)" }
];
let simTime = 0;
let accumulator = 0;
let lastTimestamp = performance.now();

let isStarted = false;
let isPaused = false;
let isFinished = false;
let isReplaying = false;
let isExportingWebm = false;
let replayIndex = 0;
let replaySpeed = 1;
let replayElapsedMs = 0;

let predictMode = true;
let prediction = null;
let evaluation = null;
let activeChallenge = null;
let challengeResult = null;
let challengeCredited = false;
let solvedCount = parseInt(localStorage.getItem("challengesSolved") || "0", 10) || 0;

let activeEquationId = null;
let showFormulaGuide = true;
let activeEquationGuide = null;

// Camera zoom & pan state
const DEFAULT_PAN_X = -1.5;
const MIN_PAN_X = -2000;
const MIN_ZOOM = 0.02;
let zoom = 1;
let panX = DEFAULT_PAN_X;
let panY = 0;
let autoFit = true;
let dragState = null;

function getPpm() {
  return PIXELS_PER_METER * zoom;
}

function updateZoomButtonsUI() {
  const pctEl = document.getElementById("zoomResetBtn");
  if (pctEl) pctEl.textContent = `${Math.round(zoom * 100)}%`;
  const fitEl = document.getElementById("zoomFitBtn");
  if (fitEl) {
    fitEl.classList.toggle("active", autoFit);
    fitEl.setAttribute("aria-pressed", String(autoFit));
  }
}

function setZoom(nextZoom, anchorCssX = null, fromManual = true) {
  if (fromManual) autoFit = false;
  const clamped = Math.max(MIN_ZOOM, Math.min(3.0, nextZoom));
  if (anchorCssX !== null) {
    const worldBefore = canvasToWorld(anchorCssX, cssHeight / 2, cssHeight, getPpm(), panX, panY).x;
    zoom = clamped;
    const worldAfter = canvasToWorld(anchorCssX, cssHeight / 2, cssHeight, getPpm(), panX, panY).x;
    panX = Math.max(MIN_PAN_X, panX + (worldBefore - worldAfter));
  } else {
    zoom = clamped;
  }
  updateZoomButtonsUI();
  renderScene();
}

function fitAllObjects(shouldRender = true) {
  let minX = DEFAULT_PAN_X;
  let maxX = 12;
  let maxY = 12;
  for (const o of objects) {
    minX = Math.min(minX, o.x - o.radius - 3);
    maxX = Math.max(maxX, o.x + o.radius + 4);
    maxY = Math.max(maxY, o.y + o.radius + 4);
    for (const pt of o.trail ?? []) {
      minX = Math.min(minX, pt.x - o.radius - 3);
      maxX = Math.max(maxX, pt.x + o.radius + 4);
      maxY = Math.max(maxY, pt.y + o.radius + 4);
    }
  }
  if (activeChallenge) {
    minX = Math.min(minX, activeChallenge.targetX - 3);
    maxX = Math.max(maxX, activeChallenge.targetX + 4);
    maxY = Math.max(maxY, activeChallenge.targetY + 4);
  }
  if (prediction) {
    minX = Math.min(minX, prediction.x - 3);
    maxX = Math.max(maxX, prediction.x + 3);
    maxY = Math.max(maxY, prediction.y + 3);
  }

  const plotW = Math.max(200, cssWidth - 72);
  const plotH = Math.max(150, cssHeight - 54);
  const ppmX = plotW / Math.max(12, maxX - minX);
  const ppmY = plotH / Math.max(8, maxY);
  const targetZoom = Math.min(1, Math.max(MIN_ZOOM, Math.min(ppmX, ppmY) / PIXELS_PER_METER));

  panX = minX;
  panY = 0;
  zoom = targetZoom;
  updateZoomButtonsUI();
  if (shouldRender) renderScene();
}

function resizeCanvas() {
  const wrapper = canvas.parentElement;
  if (!wrapper) return;
  cssWidth = wrapper.clientWidth || 800;
  cssHeight = Math.max(260, wrapper.clientHeight || cssWidth / 2);
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.floor(cssWidth * dpr);
  canvas.height = Math.floor(cssHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderScene();
}

window.addEventListener("resize", resizeCanvas);

function cloneObjectsForSnapshot(list) {
  return list.map((o) => ({
    ...o,
    trail: o.trail ? o.trail.map((pt) => ({ ...pt })) : []
  }));
}

function recordSnapshot() {
  recordedFrames.push({
    time: Math.round(simTime * 1000),
    lesson: currentLesson,
    objects: cloneObjectsForSnapshot(objects)
  });
}

function switchLesson(lesson, overrideParams = null, challenge = null) {
  if (!LESSON_CONFIG[lesson]) return;
  currentLesson = lesson;
  localStorage.setItem("currentLesson", lesson);

  activeChallenge = challenge;
  challengeResult = null;
  challengeCredited = false;
  prediction = null;
  evaluation = null;
  zoom = 1;
  panX = DEFAULT_PAN_X;
  panY = 0;
  autoFit = true;
  updateZoomButtonsUI();
  activeEquationId = LESSON_EQUATIONS[lesson]?.[0]?.id ?? null;
  // Hide visual formula guide by default in Challenge Mode so it doesn't spoil the answer (can still toggle as hint)
  showFormulaGuide = !Boolean(challenge);

  document.querySelectorAll("#nav button").forEach((btn) => {
    const isActive = btn.dataset.lesson === lesson;
    btn.classList.toggle("active", isActive);
    if (isActive) {
      btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  });
  requestAnimationFrame(updateNavScrollHints);

  renderLessonControls(
    lesson,
    {
      onAddBall: handleAddBall,
      onRandomize: handleRandomizeBalls,
      onResetSingleBall: handleResetSingleBall,
      onParamChange: handleParamChange,
      onLoadChallenge: handleLoadChallenge,
      onNextChallenge: handleNextChallenge
    },
    overrideParams,
    challenge?.highlightField ?? null
  );

  renderEquationsPanel(lesson, activeEquationId, handleSelectEquation);

  resetSimulation(false);
  handleAddBall();
}

function handleAddBall() {
  if (!currentLesson || isStarted || isReplaying || objects.length >= MAX_BALLS) return;
  if (isFinished) {
    resetSimulation(false);
  }
  const params = readLessonParams(currentLesson);
  const obj = createPhysicsObject(currentLesson, params);

  // Auto-offset if new ball would overlap any existing ball
  if (objects.length > 0) {
    let attempts = 0;
    while (
      attempts < 12 &&
      objects.some((o) => Math.hypot(o.x - obj.x, o.y - obj.y) < o.radius + obj.radius + 2.0)
    ) {
      obj.x += 4.0;
      attempts++;
    }
    obj.trail = [{ t: 0, x: obj.x, y: obj.y, vx: obj.vx, vy: obj.vy }];
    syncSliderInputs(currentLesson, { initX: Number(obj.x.toFixed(1)) });
  }

  obj.ballNum = objects.length + 1;
  obj.spawnParams = { ...params, initX: Number(obj.x.toFixed(1)) };
  if (objects.length > 0) {
    obj.customPalette = EXTRA_BALL_PALETTES[(objects.length - 1) % EXTRA_BALL_PALETTES.length];
  }

  objects.push(obj);
  selectedBallIndex = objects.length - 1;
  initialObjects = cloneObjectsForSnapshot(objects);
  updateUIState();
  renderScene();
}

function randRange(min, max, step = 0.5) {
  const steps = Math.round((max - min) / step);
  const val = min + Math.floor(Math.random() * (steps + 1)) * step;
  return Number(val.toFixed(2));
}

function buildRandomBallParams(lesson) {
  const base = readLessonParams(lesson);
  switch (lesson) {
    case "freefall":
      return {
        ...base,
        initX: randRange(2, 34, 1),
        initHeight: randRange(3, 24, 0.5),
        restitution: randRange(0.35, 0.95, 0.05),
        initVel: randRange(-5, 8, 0.5)
      };
    case "kinematics":
      return {
        ...base,
        initX: randRange(1, 30, 1),
        initY: randRange(0, 14, 0.5),
        initVelX: randRange(-12, 16, 0.5),
        initVelY: randRange(0, 14, 0.5),
        accelX: 0,
        accelY: -9.8
      };
    case "forces":
      return {
        ...base,
        initX: randRange(1, 28, 1),
        initY: randRange(0, 12, 0.5),
        force: randRange(6, 30, 1),
        angle: randRange(-25, 75, 5),
        mass: randRange(0.5, 3.5, 0.5),
        initVelX: randRange(-6, 8, 0.5),
        initVelY: randRange(-4, 6, 0.5)
      };
    case "friction":
      return {
        ...base,
        initX: randRange(0, 22, 1),
        initY: randRange(0, 8, 0.5),
        initVelX: randRange(3, 18, 0.5),
        friction: randRange(0.15, 0.95, 0.05),
        mass: randRange(0.5, 4, 0.5)
      };
    case "workEnergy":
      return {
        ...base,
        initX: randRange(2, 34, 1),
        initHeight: randRange(3, 24, 0.5),
        restitution: randRange(0.4, 0.95, 0.05),
        mass: randRange(0.5, 4, 0.5),
        initVelX: randRange(-6, 6, 0.5)
      };
    default:
      return base;
  }
}

function handleRandomizeBalls() {
  if (!currentLesson || activeChallenge || ((isStarted || isReplaying) && !isPaused)) return;
  resetSimulation(false);

  const count = 1 + Math.floor(Math.random() * 7); // 1 to 7 balls
  const spawned = [];

  for (let i = 0; i < count; i++) {
    let params = buildRandomBallParams(currentLesson);
    let obj = createPhysicsObject(currentLesson, params);
    let tries = 0;
    while (
      tries < 15 &&
      spawned.some((o) => Math.hypot(o.x - obj.x, o.y - obj.y) < o.radius + obj.radius + 1.5)
    ) {
      params = buildRandomBallParams(currentLesson);
      obj = createPhysicsObject(currentLesson, params);
      tries++;
    }
    obj.ballNum = i + 1;
    obj.spawnParams = { ...params };
    if (i > 0) {
      obj.customPalette = EXTRA_BALL_PALETTES[(i - 1) % EXTRA_BALL_PALETTES.length];
    }
    spawned.push(obj);
  }

  objects = spawned;
  selectedBallIndex = 0;
  initialObjects = cloneObjectsForSnapshot(objects);
  syncSliderInputs(currentLesson, objects[0].spawnParams);
  updateUIState();
  renderScene();
}

function handleSelectBall(idx) {
  if (idx < 0 || idx >= objects.length) return;
  selectedBallIndex = idx;
  const ball = objects[selectedBallIndex];
  syncSliderInputs(currentLesson, ball.spawnParams ?? extractParamsFromObject(ball));
  updateUIState();
  renderScene();
}

function handleResetSingleBall() {
  if (!currentLesson || isStarted || isReplaying) return;
  isFinished = false;
  simTime = 0;
  recordedFrames = [];
  evaluation = null;
  challengeResult = null;
  const params = readLessonParams(currentLesson);
  const obj = createPhysicsObject(currentLesson, params);
  obj.ballNum = 1;
  obj.spawnParams = { ...params };
  objects = [obj];
  selectedBallIndex = 0;
  initialObjects = cloneObjectsForSnapshot(objects);
  updateUIState();
  renderScene();
}

function handleParamChange() {
  if (!currentLesson || isStarted || isReplaying) return;
  const wasFinished = isFinished;
  isFinished = false;
  simTime = 0;
  recordedFrames = [];
  evaluation = null;
  challengeResult = null;

  const params = readLessonParams(currentLesson);
  if (objects.length > 1 && !wasFinished) {
    const idx = Math.max(0, Math.min(objects.length - 1, selectedBallIndex));
    const prev = objects[idx];
    const updated = createPhysicsObject(currentLesson, params);
    updated.ballNum = prev.ballNum;
    updated.customPalette = prev.customPalette;
    updated.spawnParams = { ...params };
    objects[idx] = updated;
  } else if (objects.length > 1 && wasFinished && initialObjects.length > 1) {
    objects = cloneObjectsForSnapshot(initialObjects);
    selectedBallIndex = Math.max(0, Math.min(objects.length - 1, selectedBallIndex));
  } else {
    const obj = createPhysicsObject(currentLesson, params);
    obj.ballNum = 1;
    obj.spawnParams = { ...params };
    objects = [obj];
    selectedBallIndex = 0;
  }
  initialObjects = cloneObjectsForSnapshot(objects);
  updateUIState();
  renderScene();
}

function handleSelectEquation(eqId) {
  activeEquationId = eqId;
  renderEquationsPanel(currentLesson, activeEquationId, handleSelectEquation);
  updateUIState();
  renderScene();
}

function handleLoadChallenge() {
  if (!currentLesson || ((isStarted || isReplaying) && !isPaused)) return;
  if (activeChallenge) {
    switchLesson(currentLesson, null, null);
    return;
  }
  handleNextChallenge();
}

function handleNextChallenge() {
  if (!currentLesson || ((isStarted || isReplaying) && !isPaused)) return;
  const challenge = generateChallenge(currentLesson);
  if (!challenge) return;
  switchLesson(currentLesson, challenge.defaults, challenge);
}

function toggleStartPause() {
  if (isReplaying) {
    isPaused = !isPaused;
    updateUIState();
    return;
  }

  // 1-click Play Again when run is already finished
  if (isFinished) {
    isFinished = false;
    simTime = 0;
    recordedFrames = [];
    evaluation = null;
    challengeResult = null;
    if (initialObjects.length > 0) {
      objects = cloneObjectsForSnapshot(initialObjects);
    } else {
      handleParamChange();
    }
  }

  if (!isStarted && !isFinished && objects.length > 0) {
    initialObjects = cloneObjectsForSnapshot(objects);
    isStarted = true;
    isPaused = false;
    simTime = 0;
    accumulator = 0;
    recordedFrames = [];
    evaluation = null;
    challengeResult = null;
    recordSnapshot();
    updateUIState();
    return;
  }

  if (isStarted && !isFinished) {
    isPaused = !isPaused;
    updateUIState();
  }
}

function finishSimulation() {
  if (!isStarted || isFinished) return;
  isStarted = false;
  isPaused = false;
  isFinished = true;

  if (objects.length > 0) {
    const primary = objects[0];
    if (prediction) {
      evaluation = evaluatePrediction(prediction, primary, currentLesson);
    }
    if (activeChallenge) {
      challengeResult = evaluateChallenge(activeChallenge, primary, currentLesson);
      if (challengeResult.passed && !challengeCredited) {
        challengeCredited = true;
        solvedCount += 1;
        localStorage.setItem("challengesSolved", String(solvedCount));
      }
    }
  }

  const slider = document.getElementById("replaySlider");
  if (slider && recordedFrames.length > 0) {
    slider.max = String(recordedFrames.length - 1);
    slider.value = String(recordedFrames.length - 1);
  }

  updateUIState();
  renderScene();
}

function evaluateChallenge(challenge, obj, lesson) {
  let checkX = obj.x;
  let checkY = Math.max(0, obj.y - obj.radius);
  let detailText = "";
  let hintText = "";
  let shortVal = "";

  if (lesson === "freefall" || lesson === "workEnergy") {
    checkY = obj.postImpactMaxY > 0 ? obj.postImpactMaxY : checkY;
    shortVal = `${checkY.toFixed(2)} m`;
    detailText = `Your 1st bounce peaked at ${checkY.toFixed(2)} m (Target: ${challenge.targetY.toFixed(2)} m).`;
    hintText = checkY < challenge.targetY
      ? "Too low! Increase Restitution & press Play Again"
      : "Too high! Decrease Restitution & press Play Again";
  } else if (lesson === "kinematics") {
    if (challenge.targetY <= 0.1 && obj.firstImpactX !== null) {
      checkX = obj.firstImpactX;
      checkY = 0;
    }
    shortVal = `x = ${checkX.toFixed(2)} m`;
    detailText = `Your ball landed at x = ${checkX.toFixed(2)} m (Target: ${challenge.targetX.toFixed(2)} m).`;
    hintText = checkX < challenge.targetX
      ? "Too short! Increase Launch Vx or Launch Vy & press Play Again"
      : "Overshot! Lower Launch Vx or Launch Vy & press Play Again";
  } else if (lesson === "friction") {
    checkY = 0;
    shortVal = `x = ${checkX.toFixed(2)} m`;
    detailText = `Your ball stopped at x = ${checkX.toFixed(2)} m (Target: ${challenge.targetX.toFixed(2)} m).`;
    hintText = checkX < challenge.targetX
      ? "Stopped early! Lower Friction (μ) or increase Slide Speed Vx"
      : "Slid too far! Increase Friction (μ) or lower Slide Speed Vx";
  } else if (lesson === "forces") {
    const pathPts = recordedFrames
      .map((f) => f.objects?.[0])
      .filter(Boolean)
      .map((o) => ({ x: o.x, y: Math.max(0, o.y - o.radius) }));

    if (pathPts.length < 2) {
      for (const pt of obj.trail ?? []) {
        pathPts.push({ x: pt.x, y: Math.max(0, pt.y - obj.radius) });
      }
    }
    pathPts.push({ x: checkX, y: checkY });

    let bestDist = Math.hypot(checkX - challenge.targetX, checkY - challenge.targetY);
    for (let i = 0; i < pathPts.length; i++) {
      const a = pathPts[i];
      const b = pathPts[i + 1] ?? a;
      const closest = closestPointOnSegment(a.x, a.y, b.x, b.y, challenge.targetX, challenge.targetY);
      const d = Math.hypot(closest.x - challenge.targetX, closest.y - challenge.targetY);
      if (d < bestDist) {
        bestDist = d;
        checkX = closest.x;
        checkY = closest.y;
      }
    }
    shortVal = `(${checkX.toFixed(1)}, ${checkY.toFixed(1)}m)`;
    detailText = `Closest pass was (${checkX.toFixed(2)} m, ${checkY.toFixed(2)} m) vs target (${challenge.targetX.toFixed(2)} m, ${challenge.targetY.toFixed(2)} m).`;
    hintText = "Missed target. Adjust Applied Force or Force Angle & press Play Again";
  }

  const dist = Math.hypot(checkX - challenge.targetX, checkY - challenge.targetY);
  const passed = dist <= challenge.toleranceM / 2;
  return { passed, actualX: checkX, actualY: checkY, detailText, hintText, shortVal };
}

function closestPointOnSegment(ax, ay, bx, by, px, py) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return { x: ax, y: ay };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return { x: ax + t * dx, y: ay + t * dy };
}

function startReplay() {
  if (recordedFrames.length === 0) return;
  isStarted = false;
  isReplaying = true;
  isPaused = false;
  replayIndex = 0;
  replayElapsedMs = 0;
  objects = cloneObjectsForSnapshot(recordedFrames[0].objects);

  const slider = document.getElementById("replaySlider");
  if (slider) {
    slider.max = String(recordedFrames.length - 1);
    slider.value = "0";
  }

  updateUIState();
  renderScene();
}

function resetSimulation(clearChallenge = true) {
  isStarted = false;
  isPaused = false;
  isFinished = false;
  isReplaying = false;
  simTime = 0;
  accumulator = 0;
  replayIndex = 0;
  replayElapsedMs = 0;
  objects = [];
  recordedFrames = [];
  evaluation = null;
  challengeResult = null;
  if (clearChallenge) {
    activeChallenge = null;
  }

  updateUIState();
  renderScene();
}

function findBallAtCanvasPoint(cx, cy) {
  if (objects.length <= 1) return -1;
  const ppm = getPpm();
  let bestIdx = -1;
  let bestDistPx = Infinity;
  objects.forEach((o, idx) => {
    const pos = worldToCanvas(o.x, o.y, cssHeight, ppm, panX, panY);
    const dPx = Math.hypot(cx - pos.cx, cy - pos.cy);
    const hitRadiusPx = Math.max(22, o.radius * ppm + 10);
    if (dPx <= hitRadiusPx && dPx < bestDistPx) {
      bestDistPx = dPx;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function handleCanvasPointerDown(e) {
  if (e.button !== 0 && e.button !== 1) return;

  // Select a ball immediately on pointerdown so moving balls are easy to click during animation
  if (e.button === 0 && objects.length > 1) {
    const rect = canvas.getBoundingClientRect();
    const hitIdx = findBallAtCanvasPoint(e.clientX - rect.left, e.clientY - rect.top);
    if (hitIdx !== -1) {
      dragState = null;
      handleSelectBall(hitIdx);
      return;
    }
  }

  dragState = {
    startX: e.clientX,
    startY: e.clientY,
    startPanX: panX,
    startPanY: panY,
    moved: false
  };
}

function handleCanvasPointerMove(e) {
  if (!dragState) return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  if (!dragState.moved && Math.hypot(dx, dy) > 4) {
    dragState.moved = true;
  }
  if (dragState.moved) {
    autoFit = false;
    panX = Math.max(MIN_PAN_X, dragState.startPanX - dx / getPpm());
    panY = Math.max(0, Math.min(80, dragState.startPanY + dy / getPpm()));
    updateZoomButtonsUI();
    renderScene();
  }
}

function handleCanvasPointerUp(e) {
  if (!dragState) return;
  const wasDrag = dragState.moved;
  dragState = null;
  if (wasDrag) return;

  const rect = canvas.getBoundingClientRect();
  const cx = e.clientX - rect.left;
  const cy = e.clientY - rect.top;
  if (cx < ORIGIN_X || cy > cssHeight - GROUND_OFFSET_Y) return;
  const ppm = getPpm();
  const world = canvasToWorld(cx, cy, cssHeight, ppm, panX, panY);

  if (!predictMode || activeChallenge || !currentLesson || isStarted || isReplaying) return;
  if (isFinished) {
    handleParamChange();
  }

  if (currentLesson === "friction" && world.y < 1.2) {
    world.y = 0;
  }

  prediction = world;
  updateUIState();
  renderScene();
}

function getSelectedBall() {
  if (objects.length === 0) return null;
  selectedBallIndex = Math.max(0, Math.min(objects.length - 1, selectedBallIndex));
  return objects[selectedBallIndex];
}

function updateUIState() {
  canvas.classList.toggle("predict-cursor", predictMode && !activeChallenge && !isStarted && !isReplaying);

  syncActionButtons({
    hasLesson: Boolean(currentLesson),
    hasObjects: objects.length > 0,
    objectCount: objects.length,
    isStarted,
    isPaused,
    isFinished,
    isReplaying,
    hasFrames: recordedFrames.length > 0,
    hasChallenge: Boolean(activeChallenge)
  });

  renderBallSelector(objects, selectedBallIndex, currentLesson, handleSelectBall, false);
  updateMultiBallStats(objects, selectedBallIndex, currentLesson, handleSelectBall);

  updatePredictionCard({
    predictMode,
    prediction,
    evaluation,
    challenge: activeChallenge,
    challengeResult,
    isFinished,
    isStarted,
    solvedCount
  });

  const activeBall = getSelectedBall();
  const displayTime = isReplaying && recordedFrames[replayIndex]
    ? recordedFrames[replayIndex].time / 1000
    : simTime;
  const params = activeBall?.spawnParams ?? (currentLesson ? readLessonParams(currentLesson) : {});
  const eqOpts = { isChallenge: Boolean(activeChallenge), isFinished };
  activeEquationGuide = currentLesson
    ? updateEquationPanel(currentLesson, activeEquationId, params, activeBall, displayTime, showFormulaGuide, eqOpts)
    : null;

  updateTelemetryReadout(activeBall, displayTime);
  drawTelemetryChart(chartCanvas, recordedFrames, currentLesson, isReplaying ? replayIndex : -1, selectedBallIndex);
}

function renderScene() {
  if (autoFit && objects.length > 0) {
    fitAllObjects(false);
  }
  const ppm = getPpm();
  drawEnvironment(ctx, cssWidth, cssHeight, ppm, panX, panY);
  beginWorldClip(ctx, cssWidth, cssHeight);
  drawEquationGuide(ctx, activeEquationGuide, cssWidth, cssHeight, ppm, panX, panY);
  drawPredictionOverlay(ctx, prediction, evaluation, activeChallenge, cssHeight, ppm, challengeResult, panX, panY);

  if (currentLesson) {
    const showIndex = objects.length > 1;
    const showLabel = objects.length === 1;
    for (const obj of objects) {
      drawTrail(ctx, obj, cssHeight, currentLesson, ppm, panX, panY);
    }
    objects.forEach((obj, idx) => {
      drawPhysicsObject(ctx, obj, cssHeight, currentLesson, ppm, {
        panX,
        panY,
        showIndex,
        showLabel,
        isSelected: idx === selectedBallIndex
      });
    });
  }
  endWorldClip(ctx);
}

let coastStartTime = null;

function shouldAutoFinish() {
  if (objects.length === 0 || simTime < 0.4) {
    coastStartTime = null;
    return false;
  }

  if (currentLesson === "kinematics" || currentLesson === "forces") {
    if (simTime >= 15.0) return true;
    const allOnGround = objects.every((o) => o.y - o.radius <= 0.02 && Math.abs(o.vy) < 0.15);
    if (allOnGround) {
      if (coastStartTime === null) coastStartTime = simTime;
      if (simTime - coastStartTime >= 2.5) return true;
    } else {
      coastStartTime = null;
    }
    return false;
  }

  if (simTime >= 30.0) return true;
  if (currentLesson === "friction" || currentLesson === "freefall" || currentLesson === "workEnergy") {
    return objects.every((o) => o.restingOnGround && Math.abs(o.vx) < 0.02 && Math.abs(o.vy) < 0.02);
  }
  return false;
}

function tick(now) {
  const frameDt = Math.min((now - lastTimestamp) / 1000, 0.05);
  lastTimestamp = now;

  if (isStarted && !isPaused && !isFinished && currentLesson) {
    const params = readLessonParams(currentLesson);
    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      simTime += FIXED_DT;
      stepPhysics(objects, currentLesson, FIXED_DT, simTime, params);
      accumulator -= FIXED_DT;
    }

    recordSnapshot();
    const activeBall = getSelectedBall();
    const eqParams = activeBall?.spawnParams ?? params;
    activeEquationGuide = updateEquationPanel(
      currentLesson,
      activeEquationId,
      eqParams,
      activeBall,
      simTime,
      showFormulaGuide,
      { isChallenge: Boolean(activeChallenge), isFinished }
    );
    renderScene();
    updateTelemetryReadout(activeBall, simTime);
    updateMultiBallStats(objects, selectedBallIndex, currentLesson, handleSelectBall);
    drawTelemetryChart(chartCanvas, recordedFrames, currentLesson, -1, selectedBallIndex);

    if (shouldAutoFinish()) {
      finishSimulation();
    }
  } else if (isReplaying && !isPaused && recordedFrames.length > 0) {
    replayElapsedMs += frameDt * 1000 * replaySpeed;
    while (
      replayIndex < recordedFrames.length - 1 &&
      recordedFrames[replayIndex + 1].time <= replayElapsedMs
    ) {
      replayIndex++;
    }

    const frame = recordedFrames[replayIndex];
    objects = cloneObjectsForSnapshot(frame.objects);

    const slider = document.getElementById("replaySlider");
    if (slider) slider.value = String(replayIndex);

    const activeBall = getSelectedBall();
    const params = activeBall?.spawnParams ?? (currentLesson ? readLessonParams(currentLesson) : {});
    activeEquationGuide = updateEquationPanel(
      currentLesson,
      activeEquationId,
      params,
      activeBall,
      frame.time / 1000,
      showFormulaGuide,
      { isChallenge: Boolean(activeChallenge), isFinished }
    );
    renderScene();
    updateTelemetryReadout(activeBall, frame.time / 1000);
    updateMultiBallStats(objects, selectedBallIndex, currentLesson, handleSelectBall);
    drawTelemetryChart(chartCanvas, recordedFrames, currentLesson, replayIndex, selectedBallIndex);

    if (replayIndex >= recordedFrames.length - 1) {
      isReplaying = false;
      isPaused = false;
      updateUIState();
    }
  }

  requestAnimationFrame(tick);
}

function downloadJson() {
  if (recordedFrames.length === 0) return;
  triggerDownload(
    new Blob([JSON.stringify(recordedFrames, null, 2)], { type: "application/json" }),
    `${currentLesson || "sim"}-replay.json`
  );
}

function downloadCsv() {
  if (recordedFrames.length === 0) return;
  const isMultiBall = recordedFrames.some((f) => (f.objects?.length ?? 0) > 1);
  const header = isMultiBall
    ? "time_s,ball_num,x_m,height_m,vx_ms,vy_ms,speed_ms,pe_j,ke_j,total_e_j,energy_lost_j"
    : "time_s,x_m,height_m,vx_ms,vy_ms,speed_ms,pe_j,ke_j,total_e_j,energy_lost_j";
  const rows = [];
  for (const f of recordedFrames) {
    const timeStr = (f.time / 1000).toFixed(3);
    const list = isMultiBall ? (f.objects ?? []) : [f.objects?.[0]];
    list.forEach((obj, idx) => {
      if (!obj) return;
      const t = computeTelemetry(obj);
      const cols = [
        timeStr,
        ...(isMultiBall ? [String(obj.ballNum ?? idx + 1)] : []),
        t.x.toFixed(4),
        t.height.toFixed(4),
        t.vx.toFixed(4),
        t.vy.toFixed(4),
        t.speed.toFixed(4),
        t.pe.toFixed(4),
        t.ke.toFixed(4),
        t.totalE.toFixed(4),
        t.energyLost.toFixed(4)
      ];
      rows.push(cols.join(","));
    });
  }
  triggerDownload(new Blob([[header, ...rows].join("\n")], { type: "text/csv" }), `${currentLesson || "sim"}-telemetry.csv`);
}

function downloadWebm() {
  if (recordedFrames.length === 0 || isExportingWebm) return;
  if (!canvas.captureStream || typeof MediaRecorder === "undefined") {
    alert("WebM video export is not supported in this browser. Try JSON or CSV export instead.");
    return;
  }

  const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const supportedMime =
    typeof MediaRecorder.isTypeSupported === "function"
      ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m))
      : "video/webm";

  if (!supportedMime) {
    alert("WebM video export is not supported in this browser. Try JSON or CSV export instead.");
    return;
  }

  const webmBtn = document.getElementById("exportWebmBtn");
  const prevLabel = webmBtn?.textContent ?? "Video (.webm)";
  const prevObjects = cloneObjectsForSnapshot(objects);
  const prevReplaying = isReplaying;
  const prevPaused = isPaused;

  isExportingWebm = true;
  isReplaying = false;
  isPaused = true;
  if (webmBtn) {
    webmBtn.disabled = true;
    webmBtn.textContent = "Exporting...";
  }

  const finishExport = (shouldDownload, chunks) => {
    isExportingWebm = false;
    isReplaying = prevReplaying;
    isPaused = prevPaused;
    objects = prevObjects;
    renderScene();
    if (webmBtn) {
      webmBtn.disabled = false;
      webmBtn.textContent = prevLabel;
    }
    if (shouldDownload && chunks.length > 0) {
      triggerDownload(new Blob(chunks, { type: "video/webm" }), `${currentLesson || "sim"}-replay.webm`);
    }
  };

  let recorder;
  const chunks = [];
  try {
    const stream = canvas.captureStream(60);
    recorder = new MediaRecorder(stream, { mimeType: supportedMime });
  } catch {
    finishExport(false, chunks);
    alert("Could not start WebM video recording in this browser. Try JSON or CSV export instead.");
    return;
  }

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.onerror = () => finishExport(false, chunks);
  recorder.onstop = () => finishExport(true, chunks);

  let idx = 0;
  let startTs = null;
  recorder.start();

  const renderExportFrame = (ts) => {
    if (!isExportingWebm) return;
    if (!startTs) startTs = ts;
    const elapsed = (ts - startTs) * replaySpeed;
    while (idx < recordedFrames.length - 1 && recordedFrames[idx + 1].time <= elapsed) {
      idx++;
    }
    objects = cloneObjectsForSnapshot(recordedFrames[idx].objects);
    renderScene();
    if (idx < recordedFrames.length - 1) {
      requestAnimationFrame(renderExportFrame);
    } else {
      setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 120);
    }
  };
  requestAnimationFrame(renderExportFrame);
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

document.querySelectorAll("#nav button").forEach((btn) => {
  btn.addEventListener("click", () => switchLesson(btn.dataset.lesson));
});

canvas.addEventListener("pointerdown", handleCanvasPointerDown);
window.addEventListener("pointermove", handleCanvasPointerMove);
window.addEventListener("pointerup", handleCanvasPointerUp);
canvas.addEventListener("wheel", (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
  setZoom(zoom * factor, e.clientX - rect.left);
}, { passive: false });

document.getElementById("zoomInBtn")?.addEventListener("click", () => setZoom(zoom * 1.25));
document.getElementById("zoomOutBtn")?.addEventListener("click", () => setZoom(zoom / 1.25));
document.getElementById("zoomResetBtn")?.addEventListener("click", () => {
  autoFit = false;
  panX = DEFAULT_PAN_X;
  panY = 0;
  setZoom(1, null, true);
});
document.getElementById("zoomFitBtn")?.addEventListener("click", () => {
  autoFit = !autoFit;
  if (autoFit) {
    fitAllObjects(true);
  } else {
    updateZoomButtonsUI();
  }
});
document.getElementById("startBtn")?.addEventListener("click", toggleStartPause);
document.getElementById("finishBtn")?.addEventListener("click", finishSimulation);
document.getElementById("replayBtn")?.addEventListener("click", startReplay);
document.getElementById("resetBtn")?.addEventListener("click", () => {
  isStarted = false;
  isReplaying = false;
  isPaused = false;
  isFinished = true; // triggers restoring initialObjects (multi-ball safe)
  handleParamChange();
});

document.getElementById("predictModeToggle")?.addEventListener("change", (e) => {
  predictMode = e.target.checked;
  if (!predictMode) prediction = null;
  updateUIState();
  renderScene();
});

document.getElementById("clearPinBtn")?.addEventListener("click", () => {
  prediction = null;
  evaluation = null;
  updateUIState();
  renderScene();
});

document.getElementById("replaySpeed")?.addEventListener("change", (e) => {
  replaySpeed = parseFloat(e.target.value) || 1;
});

document.getElementById("replaySlider")?.addEventListener("input", (e) => {
  if (recordedFrames.length === 0) return;
  const idx = parseInt(e.target.value, 10);
  if (Number.isNaN(idx) || idx < 0 || idx >= recordedFrames.length) return;

  isStarted = false;
  isReplaying = true;
  isPaused = true;
  replayIndex = idx;
  replayElapsedMs = recordedFrames[idx].time;
  objects = cloneObjectsForSnapshot(recordedFrames[idx].objects);
  renderScene();
  updateUIState();
});

document.getElementById("showFormulaGuideToggle")?.addEventListener("change", (e) => {
  showFormulaGuide = e.target.checked;
  updateUIState();
  renderScene();
});

document.getElementById("exportJsonBtn")?.addEventListener("click", downloadJson);
document.getElementById("exportCsvBtn")?.addEventListener("click", downloadCsv);
document.getElementById("exportWebmBtn")?.addEventListener("click", downloadWebm);

const helpModal = document.getElementById("helpModal");
document.getElementById("helpBtn")?.addEventListener("click", () => {
  helpModal?.showModal();
  helpModal?.focus();
});
document.getElementById("closeHelpBtn")?.addEventListener("click", () => helpModal?.close());
helpModal?.addEventListener("click", (e) => {
  if (e.target === helpModal) helpModal.close();
});

const MOON_PATH = '<path d="M13.5 10.2A5.5 5.5 0 0 1 5.8 2.5a5.5 5.5 0 1 0 7.7 7.7z"/>';
const SUN_PATH = '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/>';

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  localStorage.setItem("theme", isDark ? "dark" : "light");

  const labelEl = document.getElementById("themeBtnLabel");
  const iconEl = document.getElementById("themeIcon");
  if (labelEl) labelEl.textContent = isDark ? "Light" : "Dark";
  if (iconEl) iconEl.innerHTML = isDark ? SUN_PATH : MOON_PATH;

  renderScene();
  drawTelemetryChart(chartCanvas, recordedFrames, currentLesson, isReplaying ? replayIndex : -1, selectedBallIndex);
}

document.getElementById("themeBtn")?.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
});

window.addEventListener("keydown", (e) => {
  if (helpModal?.open) return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.code === "Space") {
    e.preventDefault();
    toggleStartPause();
  } else if (e.key === "r" || e.key === "R") {
    document.getElementById("resetBtn")?.click();
  } else if (e.key === "f" || e.key === "F") {
    document.getElementById("zoomFitBtn")?.click();
  }
});

const navEl = document.getElementById("nav");
const navLeftBtn = document.getElementById("navLeftBtn");
const navRightBtn = document.getElementById("navRightBtn");

function updateNavScrollHints() {
  if (!navEl) return;
  const maxScroll = navEl.scrollWidth - navEl.clientWidth;
  if (navLeftBtn) navLeftBtn.classList.toggle("hidden", navEl.scrollLeft <= 4);
  if (navRightBtn) navRightBtn.classList.toggle("hidden", maxScroll <= 4 || navEl.scrollLeft >= maxScroll - 4);
}

navEl?.addEventListener("scroll", updateNavScrollHints);
window.addEventListener("resize", updateNavScrollHints);
navLeftBtn?.addEventListener("click", () => navEl?.scrollBy({ left: -150, behavior: "smooth" }));
navRightBtn?.addEventListener("click", () => navEl?.scrollBy({ left: 150, behavior: "smooth" }));

applyTheme(localStorage.getItem("theme") === "dark" ? "dark" : "light");
updateNavScrollHints();

resizeCanvas();
const savedLesson = localStorage.getItem("currentLesson");
switchLesson(LESSON_CONFIG[savedLesson] ? savedLesson : "freefall");
requestAnimationFrame(tick);
