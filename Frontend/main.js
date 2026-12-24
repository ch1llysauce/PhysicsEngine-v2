import {
  FIXED_DT,
  PIXELS_PER_METER,
  ENVIRONMENT_PRESETS,
  OBJECT_PRESETS,
  createPhysicsObject,
  stepPhysics,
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
  drawWindIndicator,
  drawPhysicsObject,
  drawPredictionOverlay,
  drawEquationGuide,
  drawTelemetryChart,
  getChartFrameIndexFromX
} from "./draw.js";
import {
  MAX_BALLS,
  DEMO_PRESETS,
  LESSON_CONFIG,
  generateChallenge,
  renderLessonControls,
  readLessonParams,
  getGhostModeAvailability,
  syncEnvControls,
  updateDragDeltaBar,
  syncSliderInputs,
  extractParamsFromObject,
  renderBallSelector,
  updateMultiBallStats,
  updateTelemetryReadout,
  updatePredictionCard,
  syncAuthUI,
  syncMlStatusUI,
  renderSavedScenesDropdown,
  syncActionButtons,
  renderEquationsPanel,
  updateEquationPanel,
  extractKeyframes,
  renderReplayKeyframes,
  showAppAlert,
  showAppConfirm,
  showAppPrompt
} from "./ui.js";
import { LESSON_EQUATIONS, getEquationsForLesson } from "./equations.js";
import {
  downloadJson,
  downloadCsv,
  startWebmExport,
  buildShareUrl,
  readExperimentFromSearch,
  copyTextToClipboard
} from "./export.js";
import {
  getApiBaseUrl,
  checkBackendHealth,
  requestMlPrediction,
  requestMlChallengeSolve,
  fetchSavedScenes,
  saveSceneToBackend,
  deleteSavedScene
} from "./api.js";
import {
  isSupabaseConfigured,
  getSignedInUser,
  onAuthChange,
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  signOutUser,
  sendPasswordResetEmail,
  updateUserPassword,
  fetchCloudScenes,
  saveCloudScene,
  deleteCloudScene
} from "./supabase.js";

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const chartCanvas = document.getElementById("telemetryChart");

let cssWidth = 800;
let cssHeight = 400;

let currentLesson = null;
let objects = [];
let initialObjects = [];
let ghostObjects = [];
let initialGhostObjects = [];
let previousRunFrames = [];
let selectedBallIndex = 0;
let recordedFrames = [];

let envState = {
  planet: "earth",
  airDensity: ENVIRONMENT_PRESETS.earth.airDensity,
  objectPreset: "custom",
  massOverride: null,
  physRadius: OBJECT_PRESETS.custom.physRadius,
  dragCoeff: OBJECT_PRESETS.custom.dragCoeff,
  airDrag: false,
  showGhost: false,
  ghostMode: "vacuum",
  windX: 0
};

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
let activeDemoId = "";
let replayIndex = 0;

const MAX_UNDO_HISTORY = 30;
let undoStack = [];
let lastContinuousUndoTs = 0;
let replaySpeed = 1;
let replayElapsedMs = 0;

let predictMode = true;
let prediction = null;
let evaluation = null;
let mlOnline = false;
let mlModelLoaded = false;
let mlChecking = false;
let mlStatusError = "";
let mlCompare = false;
let mlPrediction = null;
let mlEvaluation = null;
let mlRequestSeq = 0;
let mlDebounceTimer = null;
let savedScenesCache = [];
let authUser = null;
let authMode = "signin";
let activeChallenge = null;
let challengeResult = null;
let challengeModelSolution = null;
let challengeModelGhost = null;
let challengeModelResult = null;
let challengeCredited = false;
let challengeDuelCredited = false;
let solvedCount = parseInt(localStorage.getItem("challengesSolved") || "0", 10) || 0;
let challengeStreak = parseInt(localStorage.getItem("challengeStreak") || "0", 10) || 0;
let bestStreak = parseInt(localStorage.getItem("challengeBestStreak") || "0", 10) || 0;
let duelWins = parseInt(localStorage.getItem("challengeDuelWins") || "0", 10) || 0;
let duelLosses = parseInt(localStorage.getItem("challengeDuelLosses") || "0", 10) || 0;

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
  for (const id of ["zoomFitBtn", "pipFitBtn"]) {
    const fitEl = document.getElementById(id);
    if (fitEl) {
      fitEl.classList.toggle("active", autoFit);
      fitEl.setAttribute("aria-pressed", String(autoFit));
    }
  }
}

function setZoom(nextZoom, anchorCssX = null, fromManual = true, anchorCssY = null) {
  if (fromManual) autoFit = false;
  const clamped = Math.max(MIN_ZOOM, Math.min(3.0, nextZoom));
  if (anchorCssX !== null) {
    const yPx = anchorCssY ?? cssHeight / 2;
    const worldBefore = canvasToWorld(anchorCssX, yPx, cssHeight, getPpm(), panX, panY);
    zoom = clamped;
    const worldAfter = canvasToWorld(anchorCssX, yPx, cssHeight, getPpm(), panX, panY);
    panX = Math.max(MIN_PAN_X, panX + (worldBefore.x - worldAfter.x));
    if (anchorCssY !== null) {
      panY = Math.max(0, Math.min(80, panY + (worldBefore.y - worldAfter.y)));
    }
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
  const visibleList = envState.showGhost && !activeChallenge ? [...objects, ...ghostObjects] : objects;
  for (const o of visibleList) {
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
  if (mlCompare && mlPrediction && !activeChallenge) {
    minX = Math.min(minX, mlPrediction.predictedX - 3);
    maxX = Math.max(maxX, mlPrediction.predictedX + 3);
    maxY = Math.max(maxY, mlPrediction.predictedY + 3);
  }

  const plotW = Math.max(80, cssWidth - ORIGIN_X - 16);
  const plotH = Math.max(60, cssHeight - GROUND_OFFSET_Y - 16);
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
  cssWidth = canvas.clientWidth || wrapper.clientWidth || 800;
  cssHeight = Math.max(140, canvas.clientHeight || wrapper.clientHeight || cssWidth / 2);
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

function getGhostTagText(mode) {
  if (mode === "earth") return "Earth";
  if (mode === "previous") return "Prev Run";
  return "Ideal";
}

function getPreviousRunObjectsAtTime(timeMs) {
  if (previousRunFrames.length === 0) return [];
  let chosen = previousRunFrames[0];
  for (let i = 1; i < previousRunFrames.length; i++) {
    if (previousRunFrames[i].time <= timeMs) chosen = previousRunFrames[i];
    else break;
  }
  return cloneObjectsForSnapshot(chosen.objects ?? []);
}

function createGhostFromObject(obj, lesson, mode = "vacuum") {
  const baseParams = {
    ...(obj.spawnParams ?? {}),
    initX: obj.x,
    initY: Math.max(0, obj.y - obj.radius),
    initHeight: Math.max(0, obj.y - obj.radius)
  };

  let ghostParams;
  if (mode === "earth") {
    ghostParams = {
      ...baseParams,
      gravity: ENVIRONMENT_PRESETS.earth.gravity,
      ...(lesson === "kinematics" ? { accelY: -ENVIRONMENT_PRESETS.earth.gravity } : {}),
      airDrag: Boolean(envState.airDrag),
      airDensity: envState.airDrag ? ENVIRONMENT_PRESETS.earth.airDensity : 0,
      windX: envState.airDrag ? envState.windX : 0
    };
  } else {
    ghostParams = {
      ...baseParams,
      airDrag: false,
      airDensity: 0,
      windX: 0
    };
  }

  const ghost = createPhysicsObject(lesson, ghostParams);
  ghost.x = obj.x;
  ghost.y = obj.y;
  ghost.vx = obj.vx;
  ghost.vy = obj.vy;
  ghost.ballNum = obj.ballNum;
  ghost.trail = [{ t: 0, x: ghost.x, y: ghost.y, vx: ghost.vx, vy: ghost.vy }];
  return ghost;
}

function getGhostStepParams(mode) {
  const params = readLessonParams(currentLesson, envState);
  if (mode === "earth") {
    return {
      ...params,
      gravity: ENVIRONMENT_PRESETS.earth.gravity,
      ...(currentLesson === "kinematics" ? { accelY: -ENVIRONMENT_PRESETS.earth.gravity } : {}),
      airDrag: Boolean(envState.airDrag),
      airDensity: envState.airDrag ? ENVIRONMENT_PRESETS.earth.airDensity : 0,
      windX: envState.airDrag ? envState.windX : 0
    };
  }
  return { ...params, airDrag: false, airDensity: 0, windX: 0 };
}

function fastForwardGhostToTime(targetTimeSec, mode) {
  if (!currentLesson || activeChallenge) return [];
  if (mode === "previous") return getPreviousRunObjectsAtTime(targetTimeSec * 1000);
  if (mode === "vacuum" && (!envState.airDrag || envState.airDensity <= 0)) return [];

  const baseSource = initialObjects.length > 0 ? initialObjects : objects;
  const ghosts = baseSource.map((o) => createGhostFromObject(o, currentLesson, mode));
  const stepParams = getGhostStepParams(mode);
  let t = 0;
  const maxSteps = Math.min(4000, Math.round(targetTimeSec / FIXED_DT));
  for (let i = 0; i < maxSteps; i++) {
    t += FIXED_DT;
    stepPhysics(ghosts, currentLesson, FIXED_DT, t, stepParams);
  }
  return ghosts;
}

function rebuildRecordedFrameGhosts(mode) {
  if (!currentLesson || recordedFrames.length === 0) return;
  if (mode === "previous") {
    for (const frame of recordedFrames) {
      frame.ghosts = getPreviousRunObjectsAtTime(frame.time);
    }
    return;
  }
  if (mode === "vacuum" && (!envState.airDrag || envState.airDensity <= 0)) {
    for (const frame of recordedFrames) {
      frame.ghosts = [];
    }
    return;
  }

  const baseSource = initialObjects.length > 0 ? initialObjects : (recordedFrames[0]?.objects ?? []);
  const ghosts = baseSource.map((o) => createGhostFromObject(o, currentLesson, mode));
  const stepParams = getGhostStepParams(mode);
  let t = 0;
  for (const frame of recordedFrames) {
    const targetSec = (frame.time ?? 0) / 1000;
    let guard = 0;
    while (t + FIXED_DT * 0.5 < targetSec && guard < 4000) {
      t += FIXED_DT;
      stepPhysics(ghosts, currentLesson, FIXED_DT, t, stepParams);
      guard++;
    }
    frame.ghosts = cloneObjectsForSnapshot(ghosts);
  }
}

function rebuildGhosts() {
  if (!currentLesson || activeChallenge) {
    ghostObjects = [];
    initialGhostObjects = [];
    return;
  }

  const mode = envState.ghostMode ?? "vacuum";
  if (mode === "previous") {
    ghostObjects = getPreviousRunObjectsAtTime(0);
    initialGhostObjects = cloneObjectsForSnapshot(ghostObjects);
    return;
  }

  if (mode === "vacuum" && (!envState.airDrag || envState.airDensity <= 0)) {
    ghostObjects = [];
    initialGhostObjects = [];
    return;
  }

  ghostObjects = objects.map((o) => createGhostFromObject(o, currentLesson, mode));
  initialGhostObjects = cloneObjectsForSnapshot(ghostObjects);
}

function recordSnapshot() {
  recordedFrames.push({
    time: Math.round(simTime * 1000),
    lesson: currentLesson,
    objects: cloneObjectsForSnapshot(objects),
    ghosts: cloneObjectsForSnapshot(ghostObjects),
    challengeGhost: challengeModelGhost ? cloneObjectsForSnapshot([challengeModelGhost])[0] : null
  });
}

function captureUndoSnapshot() {
  const source = isFinished && initialObjects.length > 0 ? initialObjects : objects;
  if (!currentLesson || source.length === 0) return null;
  return {
    envState: { ...envState },
    selectedBallIndex,
    activeDemoId,
    balls: cloneObjectsForSnapshot(source).map((o) => ({
      ...o,
      spawnParams: o.spawnParams ? { ...o.spawnParams } : extractParamsFromObject(o)
    }))
  };
}

function pushUndoSnapshot(continuous = false) {
  if (activeChallenge) return;
  const now = performance.now();
  if (continuous && now - lastContinuousUndoTs < 400) return;
  const snap = captureUndoSnapshot();
  if (!snap) return;
  if (continuous) lastContinuousUndoTs = now;
  undoStack.push(snap);
  if (undoStack.length > MAX_UNDO_HISTORY) undoStack.shift();
}

function handleUndo() {
  if (!currentLesson || activeChallenge || isStarted || isReplaying || undoStack.length === 0) return;
  const snap = undoStack.pop();
  if (!snap) return;

  const prevAirDrag = envState.airDrag;
  isFinished = false;
  simTime = 0;
  recordedFrames = [];
  evaluation = null;
  mlEvaluation = null;
  challengeResult = null;

  envState = { ...snap.envState };
  setActiveDemo(snap.activeDemoId);

  objects = snap.balls.map((b, i) => {
    const rebuilt = createPhysicsObject(currentLesson, b.spawnParams);
    rebuilt.ballNum = b.ballNum ?? i + 1;
    rebuilt.customPalette = b.customPalette;
    rebuilt.spawnParams = { ...b.spawnParams };
    return rebuilt;
  });
  selectedBallIndex = Math.max(0, Math.min(objects.length - 1, snap.selectedBallIndex));
  initialObjects = cloneObjectsForSnapshot(objects);
  rebuildGhosts();

  const active = getSelectedBall();
  if (active?.spawnParams) {
    syncSliderInputs(currentLesson, active.spawnParams);
  }
  if (prevAirDrag !== envState.airDrag) {
    const eqs = getEquationsForLesson(currentLesson, envState.airDrag);
    if (!eqs.some((e) => e.id === activeEquationId)) {
      activeEquationId = eqs[0]?.id ?? null;
    }
    renderEquationsPanel(currentLesson, activeEquationId, handleSelectEquation, envState.airDrag);
  }
  scheduleMlPrediction(true);
  updateUIState();
  renderScene();
}

function switchLesson(lesson, overrideParams = null, challenge = null) {
  if (!LESSON_CONFIG[lesson]) return;
  currentLesson = lesson;
  undoStack = [];
  previousRunFrames = [];
  localStorage.setItem("currentLesson", lesson);

  activeChallenge = challenge;
  if (challenge) {
    setActiveDemo("");
    envState = {
      planet: "earth",
      airDensity: ENVIRONMENT_PRESETS.earth.airDensity,
      objectPreset: "custom",
      massOverride: null,
      physRadius: OBJECT_PRESETS.custom.physRadius,
      dragCoeff: OBJECT_PRESETS.custom.dragCoeff,
      airDrag: false,
      showGhost: false,
      ghostMode: "vacuum",
      windX: 0
    };
  }
  challengeResult = null;
  challengeModelSolution = null;
  challengeModelGhost = null;
  challengeModelResult = null;
  challengeCredited = false;
  challengeDuelCredited = false;
  prediction = null;
  evaluation = null;
  mlPrediction = null;
  mlEvaluation = null;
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
      onUndo: handleUndo,
      onResetSingleBall: handleResetSingleBall,
      onParamChange: handleParamChange,
      onSelectPlanet: handleSelectPlanet,
      onSelectObjectPreset: handleSelectObjectPreset,
      onApplyPresetAll: handleApplyPresetAll,
      onEnvChange: handleEnvChange,
      onLoadChallenge: handleLoadChallenge,
      onNextChallenge: handleNextChallenge
    },
    overrideParams,
    challenge?.highlightField ?? null,
    envState
  );

  // If a non-earth planet or custom object preset is already active when switching lessons, sync sliders
  if (!challenge && !overrideParams) {
    applyEnvToLessonSliders(lesson);
  }

  renderEquationsPanel(lesson, activeEquationId, handleSelectEquation, envState.airDrag && !challenge);

  resetSimulation(false);
  handleAddBall();
  if (challenge) {
    fetchChallengeMlAttempt(lesson, challenge);
  }
}

async function fetchChallengeMlAttempt(lesson, challenge) {
  if (!mlOnline || !mlModelLoaded || !challenge) return;
  const fieldCfg = LESSON_CONFIG[lesson]?.fields?.find((f) => f.id === challenge.highlightField);
  const res = await requestMlChallengeSolve({
    lesson,
    baseParams: challenge.defaults,
    tuneField: challenge.highlightField,
    minVal: fieldCfg?.min ?? 0,
    maxVal: fieldCfg?.max ?? 25,
    step: fieldCfg?.step ?? 0.05,
    targetX: challenge.targetX,
    targetY: challenge.targetY
  });
  if (res.ok && res.solution && activeChallenge === challenge) {
    challengeModelSolution = res.solution;
  }
}

function applyEnvToLessonSliders(lesson) {
  const updates = {};
  const planet = ENVIRONMENT_PRESETS[envState.planet];
  if (planet) {
    if (lesson === "kinematics") updates.accelY = -planet.gravity;
    else updates.gravity = planet.gravity;
  }
  const preset = OBJECT_PRESETS[envState.objectPreset];
  if (preset && preset.id !== "custom") {
    if (preset.mass !== null) updates.mass = preset.mass;
    if (preset.restitution !== null) updates.restitution = preset.restitution;
  }
  if (Object.keys(updates).length > 0) {
    syncSliderInputs(lesson, updates);
  }
}

function setActiveDemo(demoId) {
  activeDemoId = demoId || "";
  const sel = document.getElementById("demoPresetSelect");
  if (sel && sel.value !== activeDemoId) {
    sel.value = activeDemoId;
  }
}

function autoResolveGhostMode() {
  if (!currentLesson || activeChallenge) return;
  const params = readLessonParams(currentLesson, envState);
  const curG = currentLesson === "kinematics"
    ? Math.abs(Number(params.accelY ?? 9.8))
    : Number(params.gravity ?? ENVIRONMENT_PRESETS[envState.planet]?.gravity ?? 9.8);
  const avail = getGhostModeAvailability(envState, curG);
  const mode = envState.ghostMode ?? avail.preferred;
  if ((mode === "vacuum" && !avail.vacuumValid) || (mode === "earth" && !avail.earthValid)) {
    envState.ghostMode = avail.preferred;
  }
}

function handleSelectPlanet(planetId) {
  if (!currentLesson || activeChallenge || isStarted || isReplaying) return;
  const planet = ENVIRONMENT_PRESETS[planetId];
  if (!planet) return;
  pushUndoSnapshot(false);
  setActiveDemo("");
  envState.planet = planet.id;
  envState.airDensity = planet.airDensity;
  if (currentLesson === "kinematics") {
    syncSliderInputs(currentLesson, { accelY: -planet.gravity });
  } else {
    syncSliderInputs(currentLesson, { gravity: planet.gravity });
  }
  autoResolveGhostMode();
  handleParamChange("__planet");
}

function handleSelectObjectPreset(presetId) {
  if (!currentLesson || activeChallenge || isStarted || isReplaying) return;
  const preset = OBJECT_PRESETS[presetId] ?? OBJECT_PRESETS.custom;
  pushUndoSnapshot(false);
  setActiveDemo("");
  envState.objectPreset = preset.id;
  envState.massOverride = preset.mass;
  envState.physRadius = preset.physRadius;
  envState.dragCoeff = preset.dragCoeff;

  const updates = {};
  if (preset.mass !== null) updates.mass = preset.mass;
  if (preset.restitution !== null) updates.restitution = preset.restitution;
  if (Object.keys(updates).length > 0) {
    syncSliderInputs(currentLesson, updates);
  }
  handleParamChange();
}

function handleApplyPresetAll() {
  if (!currentLesson || activeChallenge || isStarted || isReplaying || objects.length <= 1) return;
  const preset = OBJECT_PRESETS[envState.objectPreset] ?? OBJECT_PRESETS.custom;
  pushUndoSnapshot(false);
  setActiveDemo("");

  const sourceList = isFinished && initialObjects.length === objects.length ? initialObjects : objects;
  isFinished = false;
  simTime = 0;
  recordedFrames = [];
  evaluation = null;
  mlEvaluation = null;
  challengeResult = null;

  objects = sourceList.map((o) => {
    const merged = {
      ...(o.spawnParams ?? {}),
      objectPreset: preset.id,
      physRadius: preset.physRadius,
      dragCoeff: preset.dragCoeff,
      airDrag: envState.airDrag,
      airDensity: envState.airDensity,
      windX: envState.windX
    };
    if (preset.mass !== null) merged.mass = preset.mass;
    if (preset.restitution !== null) merged.restitution = preset.restitution;

    const rebuilt = createPhysicsObject(currentLesson, merged);
    rebuilt.ballNum = o.ballNum;
    rebuilt.customPalette = o.customPalette;
    rebuilt.spawnParams = merged;
    return rebuilt;
  });

  initialObjects = cloneObjectsForSnapshot(objects);
  rebuildGhosts();
  const active = getSelectedBall();
  if (active?.spawnParams) syncSliderInputs(currentLesson, active.spawnParams);
  scheduleMlPrediction(true);
  updateUIState();
  renderScene();
}

function handleEnvChange(patch) {
  if (!currentLesson || activeChallenge) return;
  const keys = Object.keys(patch);
  // Allow toggling Ghost visibility or switching Ghost mode live during animation, pause, finish, or replay
  if (keys.length === 1 && keys[0] === "showGhost") {
    envState = { ...envState, showGhost: Boolean(patch.showGhost) };
    if (envState.showGhost) {
      autoResolveGhostMode();
      if (isStarted || isReplaying || isFinished) {
        rebuildRecordedFrameGhosts(envState.ghostMode);
        ghostObjects = isReplaying && recordedFrames[replayIndex]
          ? cloneObjectsForSnapshot(recordedFrames[replayIndex].ghosts ?? [])
          : fastForwardGhostToTime(simTime, envState.ghostMode);
      } else {
        rebuildGhosts();
      }
    }
    updateUIState();
    renderScene();
    return;
  }

  if (keys.length === 1 && keys[0] === "ghostMode") {
    envState = { ...envState, ghostMode: patch.ghostMode };
    if (isStarted || isReplaying || isFinished) {
      rebuildRecordedFrameGhosts(envState.ghostMode);
      ghostObjects = isReplaying && recordedFrames[replayIndex]
        ? cloneObjectsForSnapshot(recordedFrames[replayIndex].ghosts ?? [])
        : fastForwardGhostToTime(simTime, envState.ghostMode);
      updateUIState();
      renderScene();
    } else {
      pushUndoSnapshot(false);
      setActiveDemo("");
      rebuildGhosts();
      updateUIState();
      renderScene();
    }
    return;
  }

  if (isStarted || isReplaying) return;
  pushUndoSnapshot(keys.includes("windX"));
  setActiveDemo("");
  const prevAirDrag = envState.airDrag;
  envState = { ...envState, ...patch };

  // When turning Air Resistance ON, automatically enable Ideal (Vacuum) ghost on non-vacuum planets
  if (!prevAirDrag && envState.airDrag && !envState.showGhost && envState.airDensity > 0) {
    envState.showGhost = true;
    envState.ghostMode = "vacuum";
  }
  autoResolveGhostMode();

  if (prevAirDrag !== envState.airDrag) {
    const eqs = getEquationsForLesson(currentLesson, envState.airDrag);
    if (!eqs.some((e) => e.id === activeEquationId)) {
      activeEquationId = eqs[0]?.id ?? null;
    }
    renderEquationsPanel(currentLesson, activeEquationId, handleSelectEquation, envState.airDrag);
  }
  handleParamChange("__env");
}

function handleAddBall() {
  if (!currentLesson || isStarted || isReplaying || objects.length >= MAX_BALLS) return;
  if (objects.length > 0) {
    pushUndoSnapshot(false);
    setActiveDemo("");
  }
  if (isFinished) {
    resetSimulation(false);
  }
  const params = readLessonParams(currentLesson, envState);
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
  rebuildGhosts();
  scheduleMlPrediction(true);
  updateUIState();
  renderScene();
}

function randRange(min, max, step = 0.5) {
  const steps = Math.round((max - min) / step);
  const val = min + Math.floor(Math.random() * (steps + 1)) * step;
  return Number(val.toFixed(2));
}

function buildRandomBallParams(lesson) {
  const base = readLessonParams(lesson, envState);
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
  pushUndoSnapshot(false);
  setActiveDemo("");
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
  rebuildGhosts();
  syncSliderInputs(currentLesson, objects[0].spawnParams);
  scheduleMlPrediction(true);
  updateUIState();
  renderScene();
}

function handleSelectBall(idx) {
  if (idx < 0 || idx >= objects.length) return;
  selectedBallIndex = idx;
  const ball = objects[selectedBallIndex];
  const sp = ball.spawnParams ?? extractParamsFromObject(ball);
  const presetKey = sp.objectPreset && OBJECT_PRESETS[sp.objectPreset] ? sp.objectPreset : "custom";
  const preset = OBJECT_PRESETS[presetKey];
  envState.objectPreset = preset.id;
  envState.massOverride = preset.mass;
  envState.physRadius = sp.physRadius ?? preset.physRadius;
  envState.dragCoeff = sp.dragCoeff ?? preset.dragCoeff;
  syncSliderInputs(currentLesson, sp);
  updateUIState();
  renderScene();
}

function handleResetSingleBall() {
  if (!currentLesson || isStarted || isReplaying) return;
  if (objects.length > 1) {
    pushUndoSnapshot(false);
    setActiveDemo("");
  }
  isFinished = false;
  simTime = 0;
  recordedFrames = [];
  evaluation = null;
  mlEvaluation = null;
  challengeResult = null;
  const params = readLessonParams(currentLesson, envState);
  const obj = createPhysicsObject(currentLesson, params);
  obj.ballNum = 1;
  obj.spawnParams = { ...params };
  objects = [obj];
  selectedBallIndex = 0;
  initialObjects = cloneObjectsForSnapshot(objects);
  rebuildGhosts();
  updateUIState();
  renderScene();
}

function handleParamChange(changedFieldId = null) {
  if (!currentLesson || isStarted || isReplaying) return;
  const wasFinished = isFinished;
  isFinished = false;
  simTime = 0;
  recordedFrames = [];
  evaluation = null;
  mlEvaluation = null;
  challengeResult = null;

  if (changedFieldId && !changedFieldId.startsWith("__")) {
    pushUndoSnapshot(true);
    setActiveDemo("");
  }
  if (changedFieldId === "gravity" || changedFieldId === "accelY") {
    envState.planet = "custom";
    autoResolveGhostMode();
  }
  if (changedFieldId === "mass" || changedFieldId === "restitution") {
    envState.objectPreset = "custom";
    envState.massOverride = null;
  }

  const params = readLessonParams(currentLesson, envState);
  const isGlobalEnvEdit = changedFieldId === "__planet" || changedFieldId === "__env";
  if (objects.length > 1 && (!wasFinished || isGlobalEnvEdit)) {
    const sourceList = wasFinished && initialObjects.length === objects.length ? initialObjects : objects;
    const idx = Math.max(0, Math.min(sourceList.length - 1, selectedBallIndex));
    const planet = ENVIRONMENT_PRESETS[envState.planet];
    objects = sourceList.map((o, i) => {
      if (i === idx && !isGlobalEnvEdit) {
        const updated = createPhysicsObject(currentLesson, params);
        updated.ballNum = o.ballNum;
        updated.customPalette = o.customPalette;
        updated.spawnParams = { ...params };
        return updated;
      }
      const merged = {
        ...(o.spawnParams ?? {}),
        airDrag: params.airDrag,
        airDensity: params.airDensity,
        windX: params.windX
      };
      if (changedFieldId === "__planet" && planet) {
        if (currentLesson === "kinematics") merged.accelY = -planet.gravity;
        else merged.gravity = planet.gravity;
      }
      const rebuilt = createPhysicsObject(currentLesson, merged);
      rebuilt.ballNum = o.ballNum;
      rebuilt.customPalette = o.customPalette;
      rebuilt.spawnParams = merged;
      return rebuilt;
    });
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
  rebuildGhosts();
  scheduleMlPrediction(false);
  updateUIState();
  renderScene();
}

function handleSelectEquation(eqId) {
  activeEquationId = eqId;
  renderEquationsPanel(currentLesson, activeEquationId, handleSelectEquation, envState.airDrag && !activeChallenge);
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
      ghostObjects = cloneObjectsForSnapshot(initialGhostObjects);
    } else {
      handleParamChange();
    }
  }

  if (!isStarted && !isFinished && objects.length > 0) {
    initialObjects = cloneObjectsForSnapshot(objects);
    rebuildGhosts();
    if (activeChallenge && challengeModelSolution) {
      const mParams = { ...activeChallenge.defaults, ...challengeModelSolution.chosenParams };
      challengeModelGhost = createPhysicsObject(currentLesson, mParams);
      challengeModelGhost.spawnParams = mParams;
    } else {
      challengeModelGhost = null;
    }
    challengeModelResult = null;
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
    if (mlCompare && mlPrediction && !activeChallenge) {
      mlEvaluation = evaluatePrediction(
        { x: mlPrediction.predictedX, y: mlPrediction.predictedY },
        primary,
        currentLesson
      );
    }
    if (activeChallenge) {
      challengeResult = evaluateChallenge(activeChallenge, primary, currentLesson, "objects");
      if (challengeModelGhost) {
        challengeModelResult = evaluateChallenge(activeChallenge, challengeModelGhost, currentLesson, "challengeGhost");
      }
      if (challengeResult.passed) {
        if (!challengeCredited) {
          challengeCredited = true;
          solvedCount += 1;
          challengeStreak += 1;
          bestStreak = Math.max(bestStreak, challengeStreak);
          localStorage.setItem("challengesSolved", String(solvedCount));
          localStorage.setItem("challengeStreak", String(challengeStreak));
          localStorage.setItem("challengeBestStreak", String(bestStreak));
        }
      } else {
        challengeStreak = 0;
        localStorage.setItem("challengeStreak", "0");
      }

      if (challengeModelResult && !challengeDuelCredited) {
        challengeDuelCredited = true;
        const diff = challengeModelResult.dist - challengeResult.dist;
        if (diff > 0.05) {
          duelWins += 1;
          localStorage.setItem("challengeDuelWins", String(duelWins));
        } else if (diff < -0.05) {
          duelLosses += 1;
          localStorage.setItem("challengeDuelLosses", String(duelLosses));
        }
      }
    }
  }

  const slider = document.getElementById("replaySlider");
  if (slider && recordedFrames.length > 0) {
    slider.max = String(recordedFrames.length - 1);
    slider.value = String(recordedFrames.length - 1);
  }

  if (!activeChallenge && recordedFrames.length > 1) {
    previousRunFrames = recordedFrames.map((f) => ({
      time: f.time,
      objects: cloneObjectsForSnapshot(f.objects)
    }));
  }

  updateUIState();
  renderScene();
}

function evaluateChallenge(challenge, obj, lesson, frameSource = "objects") {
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
      .map((f) => (frameSource === "challengeGhost" ? f.challengeGhost : f.objects?.[0]))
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
  const bullseye = dist <= challenge.toleranceM * 0.25;
  return { passed, bullseye, dist, actualX: checkX, actualY: checkY, detailText, hintText, shortVal };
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
  ghostObjects = cloneObjectsForSnapshot(recordedFrames[0].ghosts ?? []);
  challengeModelGhost = recordedFrames[0].challengeGhost
    ? cloneObjectsForSnapshot([recordedFrames[0].challengeGhost])[0]
    : null;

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
  ghostObjects = [];
  initialGhostObjects = [];
  challengeModelGhost = null;
  challengeModelResult = null;
  recordedFrames = [];
  evaluation = null;
  mlEvaluation = null;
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

function getActiveChartFrameIndex() {
  if (isReplaying) return replayIndex;
  if (isFinished && recordedFrames.length > 0) return recordedFrames.length - 1;
  return -1;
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
    hasChallenge: Boolean(activeChallenge),
    canUndo: undoStack.length > 0
  });
  syncPipPlaybackButton();

  renderBallSelector(objects, selectedBallIndex, currentLesson, handleSelectBall, false);
  updateMultiBallStats(objects, selectedBallIndex, currentLesson, handleSelectBall);

  updatePredictionCard({
    predictMode,
    prediction,
    evaluation,
    mlCompare,
    mlPrediction,
    mlEvaluation,
    mlOnline: mlOnline && mlModelLoaded,
    challenge: activeChallenge,
    challengeResult,
    challengeModelSolution,
    challengeModelResult,
    isFinished,
    isStarted,
    solvedCount,
    challengeStreak,
    bestStreak,
    duelWins,
    duelLosses
  });

  syncAuthUI(authUser, isSupabaseConfigured());

  syncMlStatusUI({
    online: mlOnline,
    modelLoaded: mlModelLoaded,
    mlCompare,
    hasChallenge: Boolean(activeChallenge),
    isRunning: isStarted || isReplaying,
    hasSelectedSavedScene: activeDemoId.startsWith("scene:"),
    isChecking: mlChecking,
    statusError: mlStatusError,
    supabaseConfigured: isSupabaseConfigured(),
    authUser,
    isLocalBackend: isLocalBackendApi()
  });

  const activeBall = getSelectedBall();
  const activeGhost = envState.showGhost ? (ghostObjects[selectedBallIndex] ?? ghostObjects[0] ?? null) : null;
  syncEnvControls(envState, activeBall, Boolean(activeChallenge), !currentLesson || isStarted || isReplaying, objects.length);
  updateDragDeltaBar(activeBall, activeGhost, currentLesson, envState, Boolean(activeChallenge), previousRunFrames.length > 0);

  const displayTime = isReplaying && recordedFrames[replayIndex]
    ? recordedFrames[replayIndex].time / 1000
    : simTime;
  const params = activeBall?.spawnParams ?? (currentLesson ? readLessonParams(currentLesson, envState) : {});
  const eqOpts = { isChallenge: Boolean(activeChallenge), isFinished, airDrag: envState.airDrag };
  activeEquationGuide = currentLesson
    ? updateEquationPanel(currentLesson, activeEquationId, params, activeBall, displayTime, showFormulaGuide, eqOpts)
    : null;

  updateTelemetryReadout(activeBall, displayTime);
  const showReplayTrack = recordedFrames.length > 0 && (!isStarted || isFinished);
  chartCanvas?.classList.toggle("can-scrub", showReplayTrack && recordedFrames.length > 1);
  const keyframes = showReplayTrack ? extractKeyframes(recordedFrames, selectedBallIndex) : [];
  const activeKfIdx = getActiveChartFrameIndex();
  renderReplayKeyframes(keyframes, activeKfIdx, showReplayTrack, jumpToReplayFrame, recordedFrames.length);
  drawTelemetryChart(
    chartCanvas,
    recordedFrames,
    currentLesson,
    activeKfIdx,
    selectedBallIndex,
    envState.showGhost && !activeChallenge
  );
}

function renderScene() {
  if (autoFit && objects.length > 0) {
    fitAllObjects(false);
  }
  const ppm = getPpm();
  drawEnvironment(ctx, cssWidth, cssHeight, ppm, panX, panY);
  beginWorldClip(ctx, cssWidth, cssHeight);
  drawEquationGuide(ctx, activeEquationGuide, cssWidth, cssHeight, ppm, panX, panY);
  drawPredictionOverlay(
    ctx,
    prediction,
    evaluation,
    activeChallenge,
    cssHeight,
    ppm,
    challengeResult,
    panX,
    panY,
    mlCompare && !activeChallenge ? mlPrediction : null,
    mlCompare && !activeChallenge ? mlEvaluation : null
  );

  if (currentLesson) {
    const showIndex = objects.length > 1;
    const showLabel = objects.length === 1;

    // Render Model's Challenge Duel ghost during/after run (never before Play so zero spoilers)
    if (activeChallenge && challengeModelGhost && (isStarted || isFinished || isReplaying)) {
      drawTrail(ctx, challengeModelGhost, cssHeight, currentLesson, ppm, panX, panY, { isGhost: true });
      const real = objects[0];
      const separated = real ? Math.hypot(challengeModelGhost.x - real.x, challengeModelGhost.y - real.y) > 0.45 : true;
      drawPhysicsObject(ctx, challengeModelGhost, cssHeight, currentLesson, ppm, {
        panX,
        panY,
        isGhost: true,
        showGhostTag: separated,
        ghostTagText: "Model"
      });
    }

    // Render comparison ghost trajectories & bodies underneath real balls
    if (ghostObjects.length > 0 && envState.showGhost && !activeChallenge) {
      const ghostTagText = getGhostTagText(envState.ghostMode);
      for (const ghost of ghostObjects) {
        drawTrail(ctx, ghost, cssHeight, currentLesson, ppm, panX, panY, { isGhost: true });
      }
      ghostObjects.forEach((ghost, idx) => {
        const real = objects[idx];
        const separated = real ? Math.hypot(ghost.x - real.x, ghost.y - real.y) > 0.45 : true;
        drawPhysicsObject(ctx, ghost, cssHeight, currentLesson, ppm, {
          panX,
          panY,
          isGhost: true,
          showGhostTag: showLabel && separated,
          ghostTagText
        });
      });
    }

    for (const obj of objects) {
      drawTrail(ctx, obj, cssHeight, currentLesson, ppm, panX, panY);
    }

    // For <= 3 balls, show all preset tags (staggering vertically if two are close); for > 3, selected only
    const showAllSmallGroup = objects.length > 1 && objects.length <= 3;
    const tagOffsets = new Array(objects.length).fill(0);
    if (showAllSmallGroup) {
      const pts = objects.map((o) => worldToCanvas(o.x, o.y, cssHeight, ppm, panX, panY));
      for (let i = 1; i < pts.length; i++) {
        for (let j = 0; j < i; j++) {
          if (Math.abs(pts[i].cx - pts[j].cx) < 92 && Math.abs((pts[i].cy + tagOffsets[i]) - (pts[j].cy + tagOffsets[j])) < 24) {
            tagOffsets[i] -= 24;
          }
        }
      }
    }

    // Draw unselected balls first, selected ball last so its tag stays cleanly on top
    const drawOrder = objects
      .map((obj, idx) => ({ obj, idx }))
      .sort((a, b) => (a.idx === selectedBallIndex ? 1 : b.idx === selectedBallIndex ? -1 : 0));

    for (const { obj, idx } of drawOrder) {
      const isSelected = idx === selectedBallIndex;
      drawPhysicsObject(ctx, obj, cssHeight, currentLesson, ppm, {
        panX,
        panY,
        showIndex,
        showLabel,
        showMultiTag: showIndex && (showAllSmallGroup || isSelected),
        multiTagOffsetY: tagOffsets[idx],
        isSelected
      });
    }

    if (envState.airDrag && envState.airDensity > 0 && !activeChallenge) {
      drawWindIndicator(ctx, envState.windX, cssWidth);
    }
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
    const tracked =
      currentLesson === "kinematics" && envState.showGhost && envState.ghostMode !== "previous" && ghostObjects.length > 0 && !activeChallenge
        ? [...objects, ...ghostObjects]
        : objects;
    const allOnGround = tracked.every((o) => o.y - o.radius <= 0.02 && Math.abs(o.vy) < 0.15);
    if (allOnGround) {
      if (coastStartTime === null) coastStartTime = simTime;
      const settleTime = currentLesson === "kinematics" ? 0.6 : 2.5;
      if (simTime - coastStartTime >= settleTime) return true;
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
    const params = readLessonParams(currentLesson, envState);
    const ghostMode = envState.ghostMode ?? "vacuum";
    const ghostParams =
      ghostMode === "earth"
        ? {
            ...params,
            gravity: ENVIRONMENT_PRESETS.earth.gravity,
            ...(currentLesson === "kinematics" ? { accelY: -ENVIRONMENT_PRESETS.earth.gravity } : {}),
            airDrag: Boolean(envState.airDrag),
            airDensity: envState.airDrag ? ENVIRONMENT_PRESETS.earth.airDensity : 0,
            windX: envState.airDrag ? envState.windX : 0
          }
        : { ...params, airDrag: false, airDensity: 0, windX: 0 };
    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      simTime += FIXED_DT;
      stepPhysics(objects, currentLesson, FIXED_DT, simTime, params);
      if (ghostMode !== "previous" && ghostObjects.length > 0) {
        stepPhysics(ghostObjects, currentLesson, FIXED_DT, simTime, ghostParams);
      }
      if (activeChallenge && challengeModelGhost) {
        stepPhysics([challengeModelGhost], currentLesson, FIXED_DT, simTime, challengeModelGhost.spawnParams ?? params);
      }
      accumulator -= FIXED_DT;
    }

    if (ghostMode === "previous") {
      ghostObjects = getPreviousRunObjectsAtTime(simTime * 1000);
    }

    recordSnapshot();
    const activeBall = getSelectedBall();
    const activeGhost = envState.showGhost ? (ghostObjects[selectedBallIndex] ?? ghostObjects[0] ?? null) : null;
    const eqParams = activeBall?.spawnParams ?? params;
    activeEquationGuide = updateEquationPanel(
      currentLesson,
      activeEquationId,
      eqParams,
      activeBall,
      simTime,
      showFormulaGuide,
      { isChallenge: Boolean(activeChallenge), isFinished, airDrag: envState.airDrag }
    );
    renderScene();
    updateTelemetryReadout(activeBall, simTime);
    updateDragDeltaBar(activeBall, activeGhost, currentLesson, envState, Boolean(activeChallenge), previousRunFrames.length > 0);
    updateMultiBallStats(objects, selectedBallIndex, currentLesson, handleSelectBall);
    drawTelemetryChart(
      chartCanvas,
      recordedFrames,
      currentLesson,
      -1,
      selectedBallIndex,
      envState.showGhost && !activeChallenge
    );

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
    ghostObjects = cloneObjectsForSnapshot(frame.ghosts ?? []);
    challengeModelGhost = frame.challengeGhost
      ? cloneObjectsForSnapshot([frame.challengeGhost])[0]
      : null;

    const slider = document.getElementById("replaySlider");
    if (slider) slider.value = String(replayIndex);

    const activeBall = getSelectedBall();
    const activeGhost = envState.showGhost ? (ghostObjects[selectedBallIndex] ?? ghostObjects[0] ?? null) : null;
    const params = activeBall?.spawnParams ?? (currentLesson ? readLessonParams(currentLesson, envState) : {});
    activeEquationGuide = updateEquationPanel(
      currentLesson,
      activeEquationId,
      params,
      activeBall,
      frame.time / 1000,
      showFormulaGuide,
      { isChallenge: Boolean(activeChallenge), isFinished, airDrag: envState.airDrag }
    );
    renderScene();
    updateTelemetryReadout(activeBall, frame.time / 1000);
    updateDragDeltaBar(activeBall, activeGhost, currentLesson, envState, Boolean(activeChallenge), previousRunFrames.length > 0);
    updateMultiBallStats(objects, selectedBallIndex, currentLesson, handleSelectBall);
    drawTelemetryChart(
      chartCanvas,
      recordedFrames,
      currentLesson,
      replayIndex,
      selectedBallIndex,
      envState.showGhost && !activeChallenge
    );

    if (replayIndex >= recordedFrames.length - 1) {
      isReplaying = false;
      isPaused = false;
      updateUIState();
    }
  }

  requestAnimationFrame(tick);
}

function handleDownloadWebm() {
  if (isExportingWebm) return;
  let prevObjects = [];
  let prevGhosts = [];
  let prevReplaying = false;
  let prevPaused = false;

  startWebmExport({
    canvas,
    recordedFrames,
    currentLesson,
    replaySpeed,
    buttonEl: document.getElementById("exportWebmBtn"),
    onBegin: () => {
      prevObjects = cloneObjectsForSnapshot(objects);
      prevGhosts = cloneObjectsForSnapshot(ghostObjects);
      prevReplaying = isReplaying;
      prevPaused = isPaused;
      isExportingWebm = true;
      isReplaying = false;
      isPaused = true;
    },
    onFrame: (frame) => {
      objects = cloneObjectsForSnapshot(frame.objects);
      ghostObjects = cloneObjectsForSnapshot(frame.ghosts ?? []);
      renderScene();
    },
    onEnd: () => {
      isExportingWebm = false;
      isReplaying = prevReplaying;
      isPaused = prevPaused;
      objects = prevObjects;
      ghostObjects = prevGhosts;
      renderScene();
    }
  });
}

function loadExperimentState(spec) {
  if (!spec || !LESSON_CONFIG[spec.lesson]) return false;
  const rawEnv = spec.env ?? {};
  const planet = ENVIRONMENT_PRESETS[rawEnv.planet];
  const firstBall = Array.isArray(spec.balls) && spec.balls.length > 0 ? spec.balls[0] : {};
  const firstPreset = OBJECT_PRESETS[firstBall.objectPreset ?? rawEnv.objectPreset] ?? OBJECT_PRESETS.custom;

  envState = {
    planet: planet ? planet.id : (rawEnv.planet === "custom" ? "custom" : "earth"),
    airDensity: Number.isFinite(Number(rawEnv.airDensity))
      ? Math.max(0, Number(rawEnv.airDensity))
      : (planet ? planet.airDensity : ENVIRONMENT_PRESETS.earth.airDensity),
    objectPreset: firstPreset.id,
    massOverride: firstPreset.mass,
    physRadius: Number(firstBall.physRadius ?? firstPreset.physRadius),
    dragCoeff: Number(firstBall.dragCoeff ?? firstPreset.dragCoeff),
    airDrag: Boolean(rawEnv.airDrag),
    showGhost: Boolean(rawEnv.showGhost),
    ghostMode: ["vacuum", "earth", "previous"].includes(rawEnv.ghostMode) ? rawEnv.ghostMode : "vacuum",
    windX: Number.isFinite(Number(rawEnv.windX)) ? Math.max(-20, Math.min(20, Number(rawEnv.windX))) : 0
  };

  const ballSpecs = Array.isArray(spec.balls) && spec.balls.length > 0 ? spec.balls.slice(0, MAX_BALLS) : null;
  const firstOverrides = ballSpecs ? resolveBallSpec(ballSpecs[0], envState) : null;
  switchLesson(spec.lesson, firstOverrides, null);

  if (ballSpecs) {
    const built = ballSpecs.map((bSpec, i) => {
      const merged = resolveBallSpec(bSpec, envState);
      const obj = createPhysicsObject(spec.lesson, merged);
      obj.ballNum = i + 1;
      obj.spawnParams = { ...merged };
      if (i > 0) {
        obj.customPalette = EXTRA_BALL_PALETTES[(i - 1) % EXTRA_BALL_PALETTES.length];
      }
      return obj;
    });
    objects = built;
    selectedBallIndex = 0;
    initialObjects = cloneObjectsForSnapshot(objects);
    rebuildGhosts();
    syncSliderInputs(spec.lesson, objects[0].spawnParams);
    fitAllObjects(false);
    updateUIState();
    renderScene();
  }
  return true;
}

function resolveBallSpec(bSpec, env) {
  const preset = OBJECT_PRESETS[bSpec?.objectPreset] ?? OBJECT_PRESETS.custom;
  const out = {
    ...bSpec,
    airDrag: env.airDrag,
    airDensity: env.airDensity,
    windX: env.windX,
    objectPreset: preset.id,
    physRadius: Number(bSpec?.physRadius ?? preset.physRadius),
    dragCoeff: Number(bSpec?.dragCoeff ?? preset.dragCoeff)
  };
  if (out.mass === undefined && preset.mass !== null) out.mass = preset.mass;
  if (out.restitution === undefined && preset.restitution !== null) out.restitution = preset.restitution;
  return out;
}

function getCurrentExperimentSnapshot() {
  const source = initialObjects.length > 0 ? initialObjects : objects;
  return {
    lesson: currentLesson,
    env: {
      planet: envState.planet,
      airDensity: envState.airDensity,
      airDrag: envState.airDrag,
      showGhost: envState.showGhost,
      ghostMode: envState.ghostMode,
      windX: envState.windX
    },
    balls: source.map((o) => ({ ...(o.spawnParams ?? extractParamsFromObject(o)) }))
  };
}

let shareResetTimer = null;
async function handleShareExperiment() {
  if (!currentLesson || objects.length === 0) return;
  const snapshot = getCurrentExperimentSnapshot();
  const shareUrl = buildShareUrl(snapshot);
  try {
    window.history.replaceState(null, "", shareUrl);
  } catch {
    // Ignore history restrictions in sandboxed iframes
  }
  const copied = await copyTextToClipboard(shareUrl);
  const labelEl = document.getElementById("shareBtnLabel");
  if (labelEl) {
    labelEl.textContent = copied ? "Copied!" : "Link Ready";
    clearTimeout(shareResetTimer);
    shareResetTimer = setTimeout(() => {
      labelEl.textContent = "Share";
    }, 1800);
  }
}

document.querySelectorAll("#nav button").forEach((btn) => {
  btn.addEventListener("click", () => {
    setActiveDemo("");
    switchLesson(btn.dataset.lesson);
  });
});

canvas.addEventListener("pointerdown", handleCanvasPointerDown);
window.addEventListener("pointermove", handleCanvasPointerMove);
window.addEventListener("pointerup", handleCanvasPointerUp);
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const step = Math.min(0.22, Math.max(0.05, Math.abs(e.deltaY) * 0.0015));
  const factor = e.deltaY < 0 ? 1 + step : 1 / (1 + step);
  setZoom(zoom * factor, e.clientX - rect.left, true, e.clientY - rect.top);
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

let isPipActive = false;
let pipPos = { left: null, top: null };
let pipSize = { width: null };
let pipDrag = null;
let pipResize = null;

function applyPipSize() {
  const wrapper = document.getElementById("canvasWrapper");
  if (!wrapper || !isPipActive || pipSize.width === null) return;
  const maxW = Math.min(620, window.innerWidth - 16);
  const clampedW = Math.max(245, Math.min(maxW, pipSize.width));
  pipSize.width = clampedW;
  const canvasH = Math.max(125, Math.min(Math.round(clampedW * 0.56), window.innerHeight - 80));
  wrapper.style.width = `${clampedW}px`;
  canvas.style.height = `${canvasH}px`;
}

function clampPipPosition(left, top) {
  const wrapper = document.getElementById("canvasWrapper");
  const w = wrapper?.offsetWidth || 270;
  const h = wrapper?.offsetHeight || 190;
  const pad = 8;
  return {
    left: Math.max(pad, Math.min(window.innerWidth - w - pad, left)),
    top: Math.max(pad, Math.min(window.innerHeight - h - pad, top))
  };
}

function applyPipPosition() {
  const wrapper = document.getElementById("canvasWrapper");
  if (!wrapper || !isPipActive) return;
  if (pipPos.left === null || pipPos.top === null) {
    const w = wrapper.offsetWidth || 270;
    pipPos = clampPipPosition(window.innerWidth - w - 12, 12);
  } else {
    pipPos = clampPipPosition(pipPos.left, pipPos.top);
  }
  wrapper.style.left = `${pipPos.left}px`;
  wrapper.style.top = `${pipPos.top}px`;
}

function syncPipPlaybackButton() {
  const pipPlayBtn = document.getElementById("pipPlayBtn");
  const startLabel = document.getElementById("startBtnLabel");
  const startBtn = document.getElementById("startBtn");
  if (pipPlayBtn && startLabel) {
    const txt = startLabel.textContent || "Play";
    pipPlayBtn.textContent = txt === "Play Again" ? "Again" : txt === "Resume Replay" ? "Resume" : txt === "Pause Replay" ? "Pause" : txt;
    pipPlayBtn.disabled = Boolean(startBtn?.disabled);
  }
}

function setPipMode(nextActive) {
  isPipActive = Boolean(nextActive);
  const wrapper = document.getElementById("canvasWrapper");
  const pipHeader = document.getElementById("pipHeader");
  const pipResizeHandle = document.getElementById("pipResizeHandle");
  const placeholder = document.getElementById("canvasPipPlaceholder");
  const pinBtn = document.getElementById("pinCanvasBtn");

  if (wrapper) {
    wrapper.classList.toggle("is-pip", isPipActive);
    if (!isPipActive) {
      wrapper.style.left = "";
      wrapper.style.top = "";
      wrapper.style.width = "";
      canvas.style.height = "";
    }
  }
  if (pipHeader) pipHeader.classList.toggle("hidden", !isPipActive);
  if (pipResizeHandle) pipResizeHandle.classList.toggle("hidden", !isPipActive);
  if (placeholder) placeholder.classList.toggle("hidden", !isPipActive);
  if (pinBtn) {
    pinBtn.classList.toggle("active", isPipActive);
    pinBtn.setAttribute("aria-pressed", String(isPipActive));
  }

  if (isPipActive) {
    autoFit = true;
    updateZoomButtonsUI();
    requestAnimationFrame(() => {
      applyPipSize();
      applyPipPosition();
      resizeCanvas();
      syncPipPlaybackButton();
    });
  } else {
    requestAnimationFrame(() => resizeCanvas());
  }
}

document.getElementById("pinCanvasBtn")?.addEventListener("click", () => setPipMode(!isPipActive));
document.getElementById("pipCloseBtn")?.addEventListener("click", () => setPipMode(false));
document.getElementById("dockCanvasBtn")?.addEventListener("click", () => setPipMode(false));
document.getElementById("pipZoomOutBtn")?.addEventListener("click", () => setZoom(zoom / 1.25));
document.getElementById("pipZoomInBtn")?.addEventListener("click", () => setZoom(zoom * 1.25));
document.getElementById("pipFitBtn")?.addEventListener("click", () => {
  autoFit = !autoFit;
  if (autoFit) fitAllObjects(true);
  else updateZoomButtonsUI();
});
document.getElementById("pipPlayBtn")?.addEventListener("click", toggleStartPause);
document.getElementById("pipResetBtn")?.addEventListener("click", () => document.getElementById("resetBtn")?.click());

const pipHeaderEl = document.getElementById("pipHeader");
pipHeaderEl?.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button")) return;
  const wrapper = document.getElementById("canvasWrapper");
  if (!wrapper || !isPipActive) return;
  const rect = wrapper.getBoundingClientRect();
  pipDrag = { offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top };
  pipHeaderEl.setPointerCapture?.(e.pointerId);
});
const pipResizeEl = document.getElementById("pipResizeHandle");
pipResizeEl?.addEventListener("pointerdown", (e) => {
  const wrapper = document.getElementById("canvasWrapper");
  if (!wrapper || !isPipActive) return;
  e.preventDefault();
  e.stopPropagation();
  pipResize = { startX: e.clientX, startW: wrapper.offsetWidth };
  pipResizeEl.setPointerCapture?.(e.pointerId);
});

window.addEventListener("pointermove", (e) => {
  if (pipResize && isPipActive) {
    pipSize.width = pipResize.startW + (e.clientX - pipResize.startX);
    applyPipSize();
    applyPipPosition();
    resizeCanvas();
    return;
  }
  if (!pipDrag || !isPipActive) return;
  pipPos = clampPipPosition(e.clientX - pipDrag.offsetX, e.clientY - pipDrag.offsetY);
  applyPipPosition();
});
window.addEventListener("pointerup", () => {
  pipDrag = null;
  pipResize = null;
});
window.addEventListener("resize", () => {
  if (isPipActive) {
    applyPipSize();
    applyPipPosition();
    resizeCanvas();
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
  mlPrediction = null;
  mlEvaluation = null;
  updateUIState();
  renderScene();
});

document.getElementById("replaySpeed")?.addEventListener("change", (e) => {
  replaySpeed = parseFloat(e.target.value) || 1;
});

function jumpToReplayFrame(idx) {
  if (recordedFrames.length === 0) return;
  if (Number.isNaN(idx) || idx < 0 || idx >= recordedFrames.length) return;

  isStarted = false;
  isReplaying = true;
  isPaused = true;
  replayIndex = idx;
  replayElapsedMs = recordedFrames[idx].time;
  objects = cloneObjectsForSnapshot(recordedFrames[idx].objects);
  ghostObjects = cloneObjectsForSnapshot(recordedFrames[idx].ghosts ?? []);
  challengeModelGhost = recordedFrames[idx].challengeGhost
    ? cloneObjectsForSnapshot([recordedFrames[idx].challengeGhost])[0]
    : null;

  const slider = document.getElementById("replaySlider");
  if (slider) slider.value = String(idx);

  renderScene();
  updateUIState();
}

document.getElementById("replaySlider")?.addEventListener("input", (e) => {
  const idx = parseInt(e.target.value, 10);
  jumpToReplayFrame(idx);
});

let isScrubbingChart = false;

function scrubChartAtPointer(clientX) {
  if (recordedFrames.length < 2 || (isStarted && !isFinished)) return;
  const idx = getChartFrameIndexFromX(chartCanvas, clientX, recordedFrames);
  if (idx >= 0) jumpToReplayFrame(idx);
}

chartCanvas?.addEventListener("pointerdown", (e) => {
  if (recordedFrames.length < 2 || (isStarted && !isFinished)) return;
  isScrubbingChart = true;
  chartCanvas.setPointerCapture?.(e.pointerId);
  scrubChartAtPointer(e.clientX);
});

chartCanvas?.addEventListener("pointermove", (e) => {
  if (!isScrubbingChart) return;
  scrubChartAtPointer(e.clientX);
});

function stopChartScrub(e) {
  if (!isScrubbingChart) return;
  isScrubbingChart = false;
  if (e?.pointerId !== undefined) {
    chartCanvas?.releasePointerCapture?.(e.pointerId);
  }
}

chartCanvas?.addEventListener("pointerup", stopChartScrub);
chartCanvas?.addEventListener("pointercancel", stopChartScrub);

document.getElementById("showFormulaGuideToggle")?.addEventListener("change", (e) => {
  showFormulaGuide = e.target.checked;
  updateUIState();
  renderScene();
});

document.getElementById("exportJsonBtn")?.addEventListener("click", () => downloadJson(recordedFrames, currentLesson));
document.getElementById("exportCsvBtn")?.addEventListener("click", () => downloadCsv(recordedFrames, currentLesson));
document.getElementById("exportWebmBtn")?.addEventListener("click", handleDownloadWebm);

function scheduleMlPrediction(immediate = false) {
  clearTimeout(mlDebounceTimer);
  if (!mlCompare || !mlOnline || !mlModelLoaded || !currentLesson || activeChallenge || objects.length === 0) {
    if (!mlCompare) {
      mlPrediction = null;
      mlEvaluation = null;
    }
    return;
  }

  const runFetch = async () => {
    const seq = ++mlRequestSeq;
    const primary = initialObjects[0] ?? objects[0];
    const params = primary?.spawnParams ?? readLessonParams(currentLesson, envState);
    const res = await requestMlPrediction(currentLesson, params);
    if (seq !== mlRequestSeq) return;
    if (res.offline) {
      mlOnline = false;
      mlModelLoaded = false;
      mlCompare = false;
      mlPrediction = null;
      mlEvaluation = null;
      updateUIState();
      renderScene();
      return;
    }
    if (res.ok && res.prediction) {
      mlPrediction = res.prediction;
      mlEvaluation = null;
      updateUIState();
      renderScene();
    }
  };

  if (immediate) runFetch();
  else mlDebounceTimer = setTimeout(runFetch, 180);
}

function isLocalBackendApi() {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(getApiBaseUrl());
}

async function refreshSavedScenes() {
  if (authUser) {
    const cloud = await fetchCloudScenes();
    if (cloud.ok) {
      savedScenesCache = cloud.scenes;
      renderSavedScenesDropdown(savedScenesCache, "Saved Scenes (Cloud)");
      return;
    }
  } else if (mlOnline && isLocalBackendApi()) {
    const sc = await fetchSavedScenes();
    if (sc.ok) {
      savedScenesCache = sc.scenes;
      renderSavedScenesDropdown(savedScenesCache, "Saved Scenes (Local)");
      return;
    }
  }
  savedScenesCache = [];
  renderSavedScenesDropdown([]);
}

async function refreshBackendStatus(autoEnable = false) {
  mlChecking = true;
  mlStatusError = "";
  updateUIState();
  const health = await checkBackendHealth();
  mlChecking = false;
  mlOnline = health.online;
  mlModelLoaded = health.modelLoaded;
  mlStatusError = health.error || "";
  if (!mlOnline || !mlModelLoaded) {
    mlCompare = false;
    mlPrediction = null;
    mlEvaluation = null;
  } else if (autoEnable) {
    mlCompare = true;
  }
  await refreshSavedScenes();
  if (mlOnline && mlModelLoaded && mlCompare) {
    scheduleMlPrediction(true);
  }
  updateUIState();
  renderScene();
}

async function handleSaveScene() {
  if (!currentLesson || objects.length === 0) return;

  const canSaveLocal = mlOnline && isLocalBackendApi();
  if (!authUser && !canSaveLocal) {
    if (isSupabaseConfigured()) {
      openAuthModal("signin", "Sign in to save this experiment to your cloud library.");
    }
    return;
  }

  const defaultName = `${LESSON_CONFIG[currentLesson]?.title ?? currentLesson} (${envState.planet})`;
  const name = await showAppPrompt({
    title: "Save Experiment",
    label: "Scene Name",
    defaultValue: defaultName,
    placeholder: "Enter a name for this scene",
    confirmText: "Save"
  });
  if (!name || !name.trim()) return;

  const snapshot = getCurrentExperimentSnapshot();
  const res = authUser
    ? await saveCloudScene(name.trim(), snapshot)
    : await saveSceneToBackend(name.trim(), snapshot);

  if (!res.ok) {
    if (res.offline) {
      mlOnline = false;
      updateUIState();
    }
    await showAppAlert({
      title: "Could Not Save Scene",
      message: res.error || "Service unavailable"
    });
    return;
  }

  await refreshSavedScenes();
  if (res.scene?.id) {
    setActiveDemo(`scene:${res.scene.id}`);
  }
  updateUIState();
}

async function handleDeleteScene() {
  if (!activeDemoId.startsWith("scene:")) return;
  const canDeleteLocal = mlOnline && isLocalBackendApi();
  if (!authUser && !canDeleteLocal) return;

  const sceneId = activeDemoId.slice(6);
  const found = savedScenesCache.find((s) => s.id === sceneId);
  const label = found?.name ?? sceneId;
  const confirmed = await showAppConfirm({
    title: "Delete Saved Scene",
    message: `Delete "${label}" from your saved scenes? This cannot be undone.`,
    confirmText: "Delete",
    tone: "danger"
  });
  if (!confirmed) return;

  const res = authUser ? await deleteCloudScene(sceneId) : await deleteSavedScene(sceneId);
  if (!res.ok) {
    if (res.offline) {
      mlOnline = false;
      updateUIState();
    }
    await showAppAlert({
      title: "Could Not Delete Scene",
      message: res.error || "Service unavailable"
    });
    return;
  }
  setActiveDemo("");
  await refreshSavedScenes();
  updateUIState();
}

document.getElementById("mlCompareToggle")?.addEventListener("change", (e) => {
  mlCompare = Boolean(e.target.checked) && mlOnline && mlModelLoaded;
  if (!mlCompare) {
    mlPrediction = null;
    mlEvaluation = null;
    updateUIState();
    renderScene();
  } else {
    scheduleMlPrediction(true);
    updateUIState();
  }
});

document.getElementById("mlStatusChip")?.addEventListener("click", () => {
  refreshBackendStatus(false);
});

document.getElementById("saveSceneBtn")?.addEventListener("click", handleSaveScene);
document.getElementById("deleteSceneBtn")?.addEventListener("click", handleDeleteScene);

document.getElementById("demoPresetSelect")?.addEventListener("change", (e) => {
  const val = e.target.value;
  if (!val) {
    setActiveDemo("");
    return;
  }
  if (val.startsWith("scene:")) {
    const sceneId = val.slice(6);
    const found = savedScenesCache.find((s) => s.id === sceneId);
    if (found?.state) {
      loadExperimentState(found.state);
      setActiveDemo(val);
      scheduleMlPrediction(true);
      updateUIState();
    }
    return;
  }
  const demo = DEMO_PRESETS[val];
  if (demo) {
    loadExperimentState(demo);
    setActiveDemo(val);
    scheduleMlPrediction(true);
  }
});

document.getElementById("shareBtn")?.addEventListener("click", handleShareExperiment);

const helpModal = document.getElementById("helpModal");
document.getElementById("helpBtn")?.addEventListener("click", () => {
  helpModal?.showModal();
  helpModal?.focus();
});
document.getElementById("closeHelpBtn")?.addEventListener("click", () => helpModal?.close());
helpModal?.addEventListener("click", (e) => {
  if (e.target === helpModal) helpModal.close();
});

const authModal = document.getElementById("authModal");
const authTabSignIn = document.getElementById("authTabSignIn");
const authTabSignUp = document.getElementById("authTabSignUp");
const authTabsEl = document.getElementById("authTabs");
const authDividerEl = document.getElementById("authDivider");
const authEmailField = document.getElementById("authEmailField");
const authEmailInput = document.getElementById("authEmailInput");
const authPasswordField = document.getElementById("authPasswordField");
const authPasswordLabel = document.getElementById("authPasswordLabel");
const authPasswordInput = document.getElementById("authPasswordInput");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const togglePasswordIcon = document.getElementById("togglePasswordIcon");
const forgotPasswordBtn = document.getElementById("forgotPasswordBtn");
const authBackBtn = document.getElementById("authBackBtn");
const authMessageEl = document.getElementById("authMessage");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const googleAuthBtn = document.getElementById("googleAuthBtn");

const EYE_OPEN_SVG = '<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>';
const EYE_CLOSED_SVG = '<path d="M2 2l12 12"/><path d="M6.6 6.7A2 2 0 0 0 9.3 9.4"/><path d="M10.7 12.2A7 7 0 0 1 8 12.5C3.9 12.5 1.5 8 1.5 8a12 12 0 0 1 2.7-3.3"/><path d="M6.4 3.7A6.5 6.5 0 0 1 8 3.5C12.1 3.5 14.5 8 14.5 8a12 12 0 0 1-1.9 2.6"/>';

function setPasswordVisible(visible) {
  if (!authPasswordInput) return;
  authPasswordInput.type = visible ? "text" : "password";
  if (togglePasswordBtn) {
    togglePasswordBtn.setAttribute("aria-pressed", String(visible));
    togglePasswordBtn.setAttribute("aria-label", visible ? "Hide password" : "Show password");
  }
  if (togglePasswordIcon) {
    togglePasswordIcon.innerHTML = visible ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
  }
}

function setAuthMessage(text = "", type = "") {
  if (!authMessageEl) return;
  authMessageEl.textContent = text;
  authMessageEl.classList.toggle("hidden", !text);
  authMessageEl.classList.toggle("is-error", type === "error");
  authMessageEl.classList.toggle("is-success", type === "success");
}

function checkPasswordStrength(password) {
  const hasLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigit = /\d/.test(password);
  return {
    valid: hasLen && hasLetter && hasDigit,
    hasLen,
    hasLetter,
    hasDigit,
    message: "Password must be at least 8 characters and include both a letter and a number."
  };
}

function updatePasswordRulesUI() {
  const rulesEl = document.getElementById("authPasswordRules");
  if (!rulesEl) return;
  const showRules = authMode === "signup" || authMode === "update";
  rulesEl.classList.toggle("hidden", !showRules);
  if (!showRules) return;

  const res = checkPasswordStrength(authPasswordInput?.value || "");
  document.getElementById("pwRuleLen")?.classList.toggle("met", res.hasLen);
  document.getElementById("pwRuleLetter")?.classList.toggle("met", res.hasLetter);
  document.getElementById("pwRuleDigit")?.classList.toggle("met", res.hasDigit);
}

function setAuthMode(mode) {
  authMode = ["signup", "reset", "update"].includes(mode) ? mode : "signin";
  const isSignIn = authMode === "signin";
  const isSignUp = authMode === "signup";
  const isReset = authMode === "reset";
  const isUpdate = authMode === "update";
  const isAuthTabs = isSignIn || isSignUp;
  const requiresStrongPw = isSignUp || isUpdate;

  authTabSignIn?.classList.toggle("active", isSignIn);
  authTabSignUp?.classList.toggle("active", isSignUp);
  authTabSignIn?.setAttribute("aria-selected", String(isSignIn));
  authTabSignUp?.setAttribute("aria-selected", String(isSignUp));

  googleAuthBtn?.classList.toggle("hidden", !isAuthTabs);
  authDividerEl?.classList.toggle("hidden", !isAuthTabs);
  authTabsEl?.classList.toggle("hidden", !isAuthTabs);

  authEmailField?.classList.toggle("hidden", isUpdate);
  if (authEmailInput) authEmailInput.required = !isUpdate;

  authPasswordField?.classList.toggle("hidden", isReset);
  if (authPasswordInput) {
    authPasswordInput.required = !isReset;
    authPasswordInput.minLength = requiresStrongPw ? 8 : 6;
    authPasswordInput.placeholder = requiresStrongPw
      ? "At least 8 chars (letter + number)"
      : "Enter your password";
    authPasswordInput.autocomplete = requiresStrongPw ? "new-password" : "current-password";
  }
  if (authPasswordLabel) {
    authPasswordLabel.textContent = isUpdate ? "New Password" : "Password";
  }

  forgotPasswordBtn?.classList.toggle("hidden", !isSignIn);
  authBackBtn?.classList.toggle("hidden", !isReset);
  updatePasswordRulesUI();

  if (authSubmitBtn) {
    if (isSignUp) authSubmitBtn.textContent = "Create Account";
    else if (isReset) authSubmitBtn.textContent = "Send Reset Link";
    else if (isUpdate) authSubmitBtn.textContent = "Update Password";
    else authSubmitBtn.textContent = "Sign In";
  }
}

function openAuthModal(mode = "signin", infoText = "") {
  setPasswordVisible(false);
  setAuthMode(mode);
  setAuthMessage(infoText, "");
  if (googleAuthBtn) googleAuthBtn.disabled = false;
  authModal?.showModal();
  if (mode === "update") {
    authPasswordInput?.focus();
  } else {
    authEmailInput?.focus();
  }
}

authPasswordInput?.addEventListener("input", updatePasswordRulesUI);

togglePasswordBtn?.addEventListener("click", () => {
  const nextVisible = authPasswordInput?.type === "password";
  setPasswordVisible(nextVisible);
  authPasswordInput?.focus();
});

forgotPasswordBtn?.addEventListener("click", () => {
  setAuthMode("reset");
  setAuthMessage("Enter your email address and we will send a password reset link.", "");
  authEmailInput?.focus();
});

authBackBtn?.addEventListener("click", () => {
  setAuthMode("signin");
  setAuthMessage("", "");
});

authTabSignIn?.addEventListener("click", () => {
  setAuthMode("signin");
  setAuthMessage("", "");
});
authTabSignUp?.addEventListener("click", () => {
  setAuthMode("signup");
  setAuthMessage("", "");
});
document.getElementById("closeAuthBtn")?.addEventListener("click", () => authModal?.close());
authModal?.addEventListener("click", (e) => {
  if (e.target === authModal) authModal.close();
});

document.getElementById("authBtn")?.addEventListener("click", async () => {
  if (authUser) {
    const confirmed = await showAppConfirm({
      title: "Sign Out",
      message: `Sign out of ${authUser.email || "your account"}?`,
      confirmText: "Sign Out"
    });
    if (!confirmed) return;
    await signOutUser();
    authUser = null;
    if (activeDemoId.startsWith("scene:")) setActiveDemo("");
    await refreshSavedScenes();
    updateUIState();
    return;
  }
  openAuthModal("signin");
});

googleAuthBtn?.addEventListener("click", async () => {
  if (googleAuthBtn) googleAuthBtn.disabled = true;
  setAuthMessage("", "");
  const res = await signInWithGoogle();
  if (!res.ok) {
    if (googleAuthBtn) googleAuthBtn.disabled = false;
    setAuthMessage(res.error || "Could not start Google sign-in.", "error");
  }
});

document.getElementById("authForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = (authEmailInput?.value || "").trim();
  const password = authPasswordInput?.value || "";

  if (authMode === "reset") {
    if (!email) return;
    if (authSubmitBtn) authSubmitBtn.disabled = true;
    setAuthMessage("", "");
    const res = await sendPasswordResetEmail(email);
    if (authSubmitBtn) authSubmitBtn.disabled = false;
    if (!res.ok) {
      setAuthMessage(res.error || "Could not send reset email.", "error");
      return;
    }
    setAuthMessage("Reset link sent! Check your email inbox and open the link to set a new password.", "success");
    return;
  }

  if (authMode === "update") {
    if (!password) return;
    const strength = checkPasswordStrength(password);
    if (!strength.valid) {
      setAuthMessage(strength.message, "error");
      return;
    }
    if (authSubmitBtn) authSubmitBtn.disabled = true;
    setAuthMessage("", "");
    const res = await updateUserPassword(password);
    if (authSubmitBtn) authSubmitBtn.disabled = false;
    if (!res.ok) {
      setAuthMessage(res.error || "Could not update password.", "error");
      return;
    }
    if (authPasswordInput) authPasswordInput.value = "";
    authModal?.close();
    await showAppAlert({
      title: "Password Updated",
      message: "Your password has been updated successfully."
    });
    return;
  }

  if (!email || !password) return;
  if (authMode === "signup") {
    const strength = checkPasswordStrength(password);
    if (!strength.valid) {
      setAuthMessage(strength.message, "error");
      return;
    }
  }
  if (authSubmitBtn) authSubmitBtn.disabled = true;
  setAuthMessage("", "");
  const res = authMode === "signup"
    ? await signUpWithEmail(email, password)
    : await signInWithEmail(email, password);
  if (authSubmitBtn) authSubmitBtn.disabled = false;

  if (!res.ok) {
    setAuthMessage(res.error || "Authentication failed.", "error");
    return;
  }

  if (res.needsConfirm) {
    setAuthMessage("Account created! Check your email inbox to confirm, then sign in.", "success");
    return;
  }

  authUser = res.user;
  authModal?.close();
  await refreshSavedScenes();
  updateUIState();
});

const MOON_PATH = '<path d="M13.5 10.2A5.5 5.5 0 0 1 5.8 2.5a5.5 5.5 0 1 0 7.7 7.7z"/>';
const SUN_PATH = '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/>';

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  localStorage.setItem("theme", isDark ? "dark" : "light");

  const labelEl = document.getElementById("themeBtnLabel");
  const iconEl = document.getElementById("themeIcon");
  const themeMetaEl = document.getElementById("themeColorMeta");
  if (labelEl) labelEl.textContent = isDark ? "Light" : "Dark";
  if (iconEl) iconEl.innerHTML = isDark ? SUN_PATH : MOON_PATH;
  if (themeMetaEl) themeMetaEl.setAttribute("content", isDark ? "#121316" : "#f5f4f0");

  renderScene();
  drawTelemetryChart(
    chartCanvas,
    recordedFrames,
    currentLesson,
    getActiveChartFrameIndex(),
    selectedBallIndex,
    envState.showGhost && !activeChallenge
  );
}

document.getElementById("themeBtn")?.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
});

window.addEventListener("keydown", (e) => {
  if (helpModal?.open || authModal?.open || document.getElementById("appModal")?.open) return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "z" || e.key === "Z")) {
    e.preventDefault();
    handleUndo();
    return;
  }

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
const sharedExperiment = readExperimentFromSearch();
if (!sharedExperiment || !loadExperimentState(sharedExperiment)) {
  const savedLesson = localStorage.getItem("currentLesson");
  switchLesson(LESSON_CONFIG[savedLesson] ? savedLesson : "freefall");
}
function cleanEmptyUrlHash() {
  const hash = window.location.hash || "";
  if (hash.includes("access_token") || hash.includes("refresh_token") || hash.includes("error")) return;
  if (window.location.href.endsWith("#") || hash === "#") {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
}

window.addEventListener("hashchange", cleanEmptyUrlHash);

if (isSupabaseConfigured()) {
  onAuthChange(async (user, event) => {
    authUser = user;
    if (!user && activeDemoId.startsWith("scene:")) {
      setActiveDemo("");
    }
    cleanEmptyUrlHash();
    await refreshSavedScenes();
    updateUIState();
    if (event === "PASSWORD_RECOVERY") {
      openAuthModal("update", "Choose a new password for your account.");
    }
  });
  getSignedInUser().then(async (user) => {
    authUser = user;
    cleanEmptyUrlHash();
    await refreshSavedScenes();
    updateUIState();
  });
} else {
  cleanEmptyUrlHash();
}
refreshBackendStatus(false);
requestAnimationFrame(tick);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
