import { PIXELS_PER_METER, DEFAULT_RADIUS_M, computeTelemetry } from "./physics.js";

export const ORIGIN_X = 48;
export const GROUND_OFFSET_Y = 34;

export function worldToCanvas(xMeters, yMeters, cssHeight, ppm = PIXELS_PER_METER, panX = 0, panY = 0) {
  return {
    cx: ORIGIN_X + (xMeters - panX) * ppm,
    cy: cssHeight - GROUND_OFFSET_Y - (yMeters - panY) * ppm
  };
}

export function canvasToWorld(cx, cy, cssHeight, ppm = PIXELS_PER_METER, panX = 0, panY = 0) {
  return {
    x: panX + (cx - ORIGIN_X) / ppm,
    y: Math.max(0, panY + (cssHeight - GROUND_OFFSET_Y - cy) / ppm)
  };
}

export function beginWorldClip(ctx, cssWidth, cssHeight) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(ORIGIN_X, 0, Math.max(0, cssWidth - ORIGIN_X), Math.max(0, cssHeight - GROUND_OFFSET_Y + 4));
  ctx.clip();
}

export function endWorldClip(ctx) {
  ctx.restore();
}

const LESSON_COLORS = {
  freefall: { hi: "#6097ff", fill: "#0f62fe", stroke: "#0043ce", trail: "rgba(15, 98, 254, 0.32)" },
  kinematics: { hi: "#2da69a", fill: "#0f766e", stroke: "#115e59", trail: "rgba(15, 118, 110, 0.32)" },
  forces: { hi: "#ea7a4d", fill: "#c2410c", stroke: "#9a3412", trail: "rgba(194, 65, 12, 0.32)" },
  friction: { hi: "#7b8794", fill: "#475569", stroke: "#334155", trail: "rgba(71, 85, 105, 0.32)" },
  workEnergy: { hi: "#3b9d5e", fill: "#15803d", stroke: "#166534", trail: "rgba(21, 128, 61, 0.32)" }
};

const PRESET_VISUALS = {
  bowling: {
    label: "Bowling",
    hi: "#475569",
    fill: "#1e293b",
    stroke: "#0f172a",
    trail: "rgba(51, 65, 85, 0.4)",
    scale: 1.12,
    textFg: "#f8fafc"
  },
  basketball: {
    label: "Basketball",
    hi: "#fb923c",
    fill: "#ea580c",
    stroke: "#9a3412",
    trail: "rgba(234, 88, 12, 0.36)",
    scale: 1.04,
    textFg: "#ffffff"
  },
  tennis: {
    label: "Tennis",
    hi: "#d9f99d",
    fill: "#84cc16",
    stroke: "#4d7c0f",
    trail: "rgba(101, 163, 13, 0.38)",
    scale: 0.86,
    textFg: "#1a2e05"
  },
  pingpong: {
    label: "Ping-Pong",
    hi: "#ffffff",
    fill: "#f8fafc",
    stroke: "#64748b",
    trail: "rgba(100, 116, 139, 0.4)",
    scale: 0.72,
    textFg: "#0f172a"
  }
};

function isDarkMode() {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";
}

function getGridSteps(ppm) {
  if (ppm >= 30) return { minor: 0.5, major: 2 };
  if (ppm >= 14) return { minor: 1, major: 5 };
  if (ppm >= 7) return { minor: 2, major: 10 };
  if (ppm >= 3.2) return { minor: 5, major: 20 };
  if (ppm >= 1.5) return { minor: 10, major: 50 };
  return { minor: 25, major: 100 };
}

/**
 * Draws clean daylight-lab grid, ground plane, and adaptive SI meter rulers.
 */
export function drawEnvironment(ctx, cssWidth, cssHeight, ppm = PIXELS_PER_METER, panX = 0, panY = 0) {
  const dark = isDarkMode();
  const plotBottom = cssHeight - GROUND_OFFSET_Y;
  const groundY = plotBottom + panY * ppm;
  const { minor, major } = getGridSteps(ppm);

  // Blueprint surface
  ctx.fillStyle = dark ? "#14161a" : "#ffffff";
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const minXMeters = Math.floor(panX / minor) * minor;
  const maxXMeters = panX + (cssWidth - ORIGIN_X) / ppm;
  const minYMeters = Math.max(0, Math.floor(panY / minor) * minor);
  const maxYMeters = panY + plotBottom / ppm;

  for (let m = minXMeters; m <= maxXMeters + 1e-6; m = Number((m + minor).toFixed(4))) {
    const x = ORIGIN_X + (m - panX) * ppm;
    if (x < ORIGIN_X - 0.5) continue;
    const isMajor = Math.abs(m % major) < 1e-4 || Math.abs((m % major) - major) < 1e-4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, plotBottom);
    ctx.strokeStyle =
      Math.abs(m) < 1e-4
        ? (dark ? "#3f4451" : "#d4d1c8")
        : isMajor
          ? (dark ? "#262a33" : "#e7e5de")
          : (dark ? "#1b1e25" : "#f3f2ed");
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (let m = minYMeters; m <= maxYMeters + 1e-6; m = Number((m + minor).toFixed(4))) {
    const y = plotBottom - (m - panY) * ppm;
    if (y > plotBottom + 0.5) continue;
    const isMajor = Math.abs(m % major) < 1e-4 || Math.abs((m % major) - major) < 1e-4;
    ctx.beginPath();
    ctx.moveTo(ORIGIN_X, y);
    ctx.lineTo(cssWidth, y);
    ctx.strokeStyle = isMajor ? (dark ? "#262a33" : "#e7e5de") : (dark ? "#1b1e25" : "#f3f2ed");
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Bottom ruler background strip
  ctx.fillStyle = dark ? "#1c1f26" : "#f5f4f0";
  ctx.fillRect(0, plotBottom, cssWidth, GROUND_OFFSET_Y);

  // Ground surface line (visible when y=0 is inside viewport)
  if (groundY <= plotBottom + 1) {
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(cssWidth, groundY);
    ctx.strokeStyle = dark ? "#71717a" : "#52525b";
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(ORIGIN_X, plotBottom);
    ctx.lineTo(cssWidth, plotBottom);
    ctx.strokeStyle = dark ? "#2e323b" : "#d4d1c8";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Vertical ruler axis
  ctx.beginPath();
  ctx.moveTo(ORIGIN_X, 0);
  ctx.lineTo(ORIGIN_X, plotBottom);
  ctx.strokeStyle = dark ? "#3f4451" : "#a1a1aa";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Meter labels
  ctx.fillStyle = dark ? "#a1a1aa" : "#52525b";
  ctx.font = "11px ui-monospace, SFMono-Regular, monospace";

  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const firstMajorY = Math.max(0, Math.ceil(panY / major) * major);
  for (let m = firstMajorY; m <= maxYMeters + 1e-6; m += major) {
    const y = plotBottom - (m - panY) * ppm;
    if (y < 12 || y > plotBottom - 2) continue;
    ctx.fillText(`${Number(m.toFixed(1))}m`, ORIGIN_X - 8, y);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const firstMajorX = Math.ceil(panX / major) * major;
  for (let m = firstMajorX; m <= maxXMeters + 1e-6; m += major) {
    const x = ORIGIN_X + (m - panX) * ppm;
    if (x < ORIGIN_X + 10 || x > cssWidth - 16) continue;
    ctx.fillText(`${Number(m.toFixed(1))}m`, x, plotBottom + 8);
  }
}

/**
 * Draws strobe trail dots & path for an object.
 */
export function drawTrail(ctx, obj, cssHeight, lesson, ppm = PIXELS_PER_METER, panX = 0, panY = 0, options = {}) {
  const trail = obj.trail;
  if (!trail || trail.length < 2) return;

  const { isGhost = false } = options;
  const dark = isDarkMode();
  const presetVis = PRESET_VISUALS[obj.objectPreset] ?? null;
  const palette = presetVis ?? obj.customPalette ?? LESSON_COLORS[lesson] ?? LESSON_COLORS.freefall;

  ctx.beginPath();
  trail.forEach((pt, idx) => {
    const { cx, cy } = worldToCanvas(pt.x, pt.y, cssHeight, ppm, panX, panY);
    if (idx === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  });
  ctx.strokeStyle = isGhost
    ? (dark ? "rgba(148, 163, 184, 0.42)" : "rgba(100, 116, 139, 0.42)")
    : palette.trail;
  ctx.lineWidth = isGhost ? 1.6 : 2;
  ctx.setLineDash(isGhost ? [3, 4] : [4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (isGhost) return;

  trail.forEach((pt, idx) => {
    const alpha = 0.25 + (idx / trail.length) * 0.6;
    const { cx, cy } = worldToCanvas(pt.x, pt.y, cssHeight, ppm, panX, panY);
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(100, 116, 139, ${alpha.toFixed(2)})`;
    ctx.fill();
  });
}

/**
 * Draws a subtle canvas HUD pill indicating active horizontal wind speed & direction.
 */
export function drawWindIndicator(ctx, windX, cssWidth) {
  if (!Number.isFinite(windX) || Math.abs(windX) < 0.1) return;
  const dark = isDarkMode();
  const arrow = windX > 0 ? "→" : "←";
  const sign = windX > 0 ? "+" : "";
  const label = `Wind ${arrow} ${sign}${windX.toFixed(1)} m/s`;
  drawPillTag(ctx, label, ORIGIN_X + 10, 20, {
    bg: dark ? "rgba(30, 41, 59, 0.9)" : "rgba(241, 245, 249, 0.95)",
    fg: dark ? "#93c5fd" : "#1e3a8a",
    align: "left",
    maxW: cssWidth
  });
}

/**
 * Draws a physics object, its velocity/force vectors, and a clean non-overlapping pill tag.
 */
export function drawPhysicsObject(ctx, obj, cssHeight, lesson, ppm = PIXELS_PER_METER, options = {}) {
  const {
    isGhost = false,
    showLabel = true,
    showMultiTag = false,
    multiTagOffsetY = 0,
    showGhostTag = false,
    ghostTagText = "Ideal",
    showIndex = false,
    isSelected = false,
    panX = 0,
    panY = 0
  } = options;
  const { cx, cy } = worldToCanvas(obj.x, obj.y, cssHeight, ppm, panX, panY);
  const presetVis = PRESET_VISUALS[obj.objectPreset] ?? null;
  const visScale = presetVis && !isGhost ? presetVis.scale : 1;
  const rPx = Math.max(5.5, obj.radius * ppm * visScale);
  const palette = presetVis ?? obj.customPalette ?? LESSON_COLORS[lesson] ?? LESSON_COLORS.freefall;

  ctx.save();
  if (isGhost) ctx.globalAlpha = 0.42;

  // Dynamic ground shadow scaling with height above ground
  if (!isGhost) {
    const groundY = cssHeight - GROUND_OFFSET_Y + panY * ppm;
    if (groundY <= cssHeight - GROUND_OFFSET_Y + 4) {
      const heightM = Math.max(0, obj.y - obj.radius);
      const scale = Math.max(0.35, 1 - heightM / 45);
      const alpha = Math.max(0.06, 0.22 * scale);
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 2, rPx * scale * 1.05, Math.max(2.5, rPx * 0.22 * scale), 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(15, 23, 42, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
  }

  // 3D-shaded sphere body (or translucent dashed outline for Ideal Ghost)
  ctx.beginPath();
  ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
  if (isGhost) {
    const dark = isDarkMode();
    ctx.fillStyle = dark ? "rgba(148, 163, 184, 0.28)" : "rgba(100, 116, 139, 0.22)";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = dark ? "#cbd5e1" : "#475569";
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const grad = ctx.createRadialGradient(
      cx - rPx * 0.32,
      cy - rPx * 0.35,
      rPx * 0.12,
      cx,
      cy,
      rPx
    );
    grad.addColorStop(0, palette.hi);
    grad.addColorStop(0.7, palette.fill);
    grad.addColorStop(1, palette.stroke);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.stroke;
    ctx.stroke();

    // Subtle sport-ball markings so preset balls are immediately recognizable
    if (presetVis && rPx >= 8) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rPx - 0.8, 0, Math.PI * 2);
      ctx.clip();

      if (obj.objectPreset === "bowling") {
        ctx.fillStyle = "#020617";
        const holeR = Math.max(1.2, rPx * 0.12);
        const holes = [
          [-0.24, -0.26],
          [0.06, -0.32],
          [-0.08, -0.04]
        ];
        for (const [hx, hy] of holes) {
          ctx.beginPath();
          ctx.arc(cx + hx * rPx, cy + hy * rPx, holeR, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (obj.objectPreset === "basketball") {
        ctx.strokeStyle = "rgba(67, 20, 7, 0.55)";
        ctx.lineWidth = Math.max(1, rPx * 0.08);
        ctx.beginPath();
        ctx.moveTo(cx - rPx, cy);
        ctx.lineTo(cx + rPx, cy);
        ctx.moveTo(cx, cy - rPx);
        ctx.lineTo(cx, cy + rPx);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx - rPx * 0.88, cy, rPx * 0.72, -0.7, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + rPx * 0.88, cy, rPx * 0.72, Math.PI - 0.7, Math.PI + 0.7);
        ctx.stroke();
      } else if (obj.objectPreset === "tennis") {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = Math.max(1.1, rPx * 0.1);
        ctx.beginPath();
        ctx.arc(cx - rPx * 0.78, cy, rPx * 0.62, -0.85, 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + rPx * 0.78, cy, rPx * 0.62, Math.PI - 0.85, Math.PI + 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  const cssW = ctx.canvas.clientWidth || 800;
  const inView =
    cx + rPx >= ORIGIN_X &&
    cx - rPx <= cssW &&
    cy + rPx >= 0 &&
    cy - rPx <= cssHeight - GROUND_OFFSET_Y;

  if (isGhost && showGhostTag && inView) {
    ctx.globalAlpha = 0.9;
    const dark = isDarkMode();
    const tagBg = dark ? "rgba(51, 65, 85, 0.88)" : "rgba(71, 85, 105, 0.85)";
    if (lesson === "freefall" || lesson === "workEnergy") {
      drawPillTag(ctx, ghostTagText, cx - rPx - 8, cy, {
        bg: tagBg,
        fg: "#f8fafc",
        align: "right",
        maxW: cssW
      });
    } else {
      drawPillTag(ctx, ghostTagText, cx, Math.max(18, cy - rPx - 14), {
        bg: tagBg,
        fg: "#f8fafc",
        align: "center",
        maxW: cssW
      });
    }
  }

  if (showIndex && obj.ballNum && rPx >= 6.5) {
    ctx.fillStyle = presetVis?.textFg ?? "#ffffff";
    ctx.font = rPx >= 9 ? "700 10px ui-monospace, SFMono-Regular, monospace" : "700 9px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(obj.ballNum), cx, cy + 0.5);
  }

  if (isSelected && showIndex && !isGhost) {
    ctx.beginPath();
    ctx.arc(cx, cy, rPx + 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = isDarkMode() ? "#f8fafc" : "#0f172a";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (!isGhost) {
    // Velocity vector
    drawVector(ctx, cx, cy, obj.vx, -obj.vy, 5, "#0284c7", "v");

    // Net acceleration vector for forces & friction
    if (lesson === "forces" || lesson === "friction") {
      drawVector(ctx, cx, cy, obj.ax, -obj.ay, 4, "#d97706", "a");
    }

    if (inView && showLabel) {
      const t = computeTelemetry(obj);
      const baseText =
        lesson === "workEnergy"
          ? `PE ${t.pe.toFixed(0)}J · KE ${t.ke.toFixed(0)}J`
          : lesson === "freefall"
            ? `h: ${t.height.toFixed(2)}m`
            : `${t.speed.toFixed(1)} m/s`;
      const labelText = presetVis ? `${presetVis.label} · ${baseText}` : baseText;

      // Place tag to the right of ball if vertical-only (freefall/workEnergy) so it doesn't sit on the vertical trail
      if (lesson === "freefall" || lesson === "workEnergy") {
        drawPillTag(ctx, labelText, cx + rPx + 8, cy, {
          bg: "rgba(15, 23, 42, 0.86)",
          fg: "#ffffff",
          align: "left",
          maxW: cssW
        });
      } else {
        drawPillTag(ctx, labelText, cx, Math.max(18, cy - rPx - 14), {
          bg: "rgba(15, 23, 42, 0.86)",
          fg: "#ffffff",
          align: "center",
          maxW: cssW
        });
      }
    } else if (inView && showMultiTag && presetVis) {
      const multiTag = `#${obj.ballNum} ${presetVis.label}`;
      drawPillTag(ctx, multiTag, cx, Math.max(14, cy - rPx - 14 + multiTagOffsetY), {
        bg: isDarkMode() ? "rgba(30, 41, 59, 0.9)" : "rgba(15, 23, 42, 0.84)",
        fg: "#f8fafc",
        align: "center",
        maxW: cssW
      });
    }
  }

  ctx.restore();
}

function drawVector(ctx, startX, startY, vx, vyCanvas, scalePxPerUnit, color, label) {
  const mag = Math.hypot(vx, vyCanvas);
  if (mag < 0.05) return;

  const rawLen = mag * scalePxPerUnit;
  const clampedLen = Math.min(rawLen, 90);
  const factor = clampedLen / mag;

  const endX = startX + vx * factor;
  const endY = startY + vyCanvas * factor;

  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const angle = Math.atan2(endY - startY, endX - startX);
  const head = 7;
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - head * Math.cos(angle - Math.PI / 6), endY - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(endX - head * Math.cos(angle + Math.PI / 6), endY - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  if (label) {
    ctx.fillStyle = color;
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, endX + 5, endY);
  }
}

/**
 * Draws the user's prediction pin, ML surrogate pin, challenge target zone, and non-overlapping pill tags.
 */
export function drawPredictionOverlay(
  ctx,
  prediction,
  evaluation,
  challenge,
  cssHeight,
  ppm = PIXELS_PER_METER,
  challengeResult = null,
  panX = 0,
  panY = 0,
  mlPrediction = null,
  mlEvaluation = null
) {
  const cssW = ctx.canvas.clientWidth || 800;

  if (challenge) {
    const { cx: tx, cy: ty } = worldToCanvas(challenge.targetX, challenge.targetY, cssHeight, ppm, panX, panY);
    const halfW = (challenge.toleranceM * ppm) / 2;

    ctx.save();
    ctx.fillStyle = "rgba(21, 128, 61, 0.14)";
    ctx.strokeStyle = "#15803d";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);

    if (challenge.targetY <= 0.1) {
      ctx.fillRect(tx - halfW, ty - 14, halfW * 2, 14);
      ctx.strokeRect(tx - halfW, ty - 14, halfW * 2, 14);
    } else {
      ctx.beginPath();
      ctx.arc(tx, ty, halfW, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const dark = isDarkMode();
    drawPillTag(ctx, `Target (${challenge.targetX.toFixed(1)}, ${challenge.targetY.toFixed(1)}m)`, tx + halfW + 8, ty, {
      bg: dark ? "#1f5132" : "#166534",
      fg: "#f4f4f5",
      align: "left",
      maxW: cssW
    });

    // Show where the challenge run actually peaked/landed/stopped
    if (challengeResult) {
      const actual = worldToCanvas(challengeResult.actualX, challengeResult.actualY, cssHeight, ppm, panX, panY);
      const resColor = challengeResult.passed ? (dark ? "#3b9d5e" : "#15803d") : (dark ? "#c75151" : "#b91c1c");
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = resColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(actual.cx, actual.cy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(actual.cx, actual.cy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = resColor;
      ctx.fill();

      const tagX = actual.cx < ORIGIN_X + 110 ? actual.cx + 10 : actual.cx - 10;
      const tagAlign = actual.cx < ORIGIN_X + 110 ? "left" : "right";
      drawPillTag(ctx, `Your Peak/Stop: ${challengeResult.shortVal}`, tagX, Math.max(18, actual.cy), {
        bg: challengeResult.passed ? (dark ? "#1f5132" : "#15803d") : (dark ? "#7f2323" : "#991b1b"),
        fg: "#f4f4f5",
        align: tagAlign,
        maxW: cssW
      });
    }
    ctx.restore();
  }

  // Draw ML Surrogate Prediction Diamond Marker (teal in-dist, amber-rose tint if OOD)
  if (mlPrediction && !challenge) {
    const dark = isDarkMode();
    const { cx: mx, cy: my } = worldToCanvas(mlPrediction.predictedX, mlPrediction.predictedY, cssHeight, ppm, panX, panY);
    const inDist = mlPrediction.inDistribution !== false;
    const mlColor = inDist ? (dark ? "#2dd4bf" : "#0f766e") : (dark ? "#fbbf24" : "#b45309");
    const mlBg = inDist ? (dark ? "#134e4a" : "#0f766e") : (dark ? "#78350f" : "#b45309");

    ctx.save();
    ctx.fillStyle = mlColor;
    ctx.strokeStyle = dark ? "#0f172a" : "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx, my - 8);
    ctx.lineTo(mx + 8, my);
    ctx.lineTo(mx, my + 8);
    ctx.lineTo(mx - 8, my);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const tagPrefix = inDist ? "Model" : "Model (Unsure)";
    const mlTagY = my < 40 ? my + 22 : my - 22;
    drawPillTag(
      ctx,
      `${tagPrefix} (${mlPrediction.predictedX.toFixed(1)}, ${mlPrediction.predictedY.toFixed(1)}m)`,
      mx,
      mlTagY,
      { bg: mlBg, fg: "#f8fafc", align: "center", maxW: cssW }
    );

    if (mlEvaluation) {
      const actual = worldToCanvas(mlEvaluation.actualX, mlEvaluation.actualY, cssHeight, ppm, panX, panY);
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = mlColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(actual.cx, actual.cy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(actual.cx, actual.cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#059669";
      ctx.fill();
    }
    ctx.restore();
  }

  if (!prediction) return;

  const { cx, cy } = worldToCanvas(prediction.x, prediction.y, cssHeight, ppm, panX, panY);

  ctx.save();
  // Crosshair ring
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 13, cy);
  ctx.lineTo(cx + 13, cy);
  ctx.moveTo(cx, cy - 13);
  ctx.lineTo(cx, cy + 13);
  ctx.stroke();

  drawPillTag(ctx, `Your Pin (${prediction.x.toFixed(2)}, ${prediction.y.toFixed(2)}m)`, cx, Math.max(18, cy - 22), {
    bg: isDarkMode() ? "#7c3d12" : "#9a3412",
    fg: "#f4f4f5",
    align: "center",
    maxW: cssW
  });

  if (evaluation) {
    const dark = isDarkMode();
    const actual = worldToCanvas(evaluation.actualX, evaluation.actualY, cssHeight, ppm, panX, panY);
    const passed = evaluation.accuracy >= 80;
    const errBg = passed ? (dark ? "#1f5132" : "#15803d") : (dark ? "#7f2323" : "#991b1b");
    const errLine = passed ? (dark ? "#3b9d5e" : "#15803d") : (dark ? "#c75151" : "#b91c1c");

    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = errLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(actual.cx, actual.cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(actual.cx, actual.cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#059669";
    ctx.fill();

    const midX = (cx + actual.cx) / 2;
    const midY = (cy + actual.cy) / 2;
    const nearLeft = midX < ORIGIN_X + 95;
    drawPillTag(
      ctx,
      `Off by ${evaluation.errorMeters.toFixed(2)}m`,
      nearLeft ? midX + 12 : midX - 10,
      midY,
      {
        bg: errBg,
        fg: "#ffffff",
        align: nearLeft ? "left" : "right",
        maxW: cssW
      }
    );
  }

  ctx.restore();
}

function drawPillTag(ctx, text, x, y, { bg, fg, align = "center", maxW = 800 }) {
  ctx.save();
  ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
  const padX = 7;
  const textW = ctx.measureText(text).width;
  const boxW = textW + padX * 2;
  const boxH = 20;

  let left = x - boxW / 2;
  if (align === "left") left = x;
  if (align === "right") left = x - boxW;

  left = Math.max(ORIGIN_X + 4, Math.min(maxW - boxW - 6, left));
  const top = Math.max(4, y - boxH / 2);

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(left, top, boxW, boxH, 5);
  ctx.fill();

  ctx.fillStyle = fg;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + padX, top + boxH / 2 + 0.5);
  ctx.restore();
}

/**
 * Draws analytical equation guides (trajectory curve, height ceiling, or stopping marker).
 */
export function drawEquationGuide(ctx, guide, cssWidth, cssHeight, ppm = PIXELS_PER_METER, panX = 0, panY = 0) {
  if (!guide) return;

  const dark = isDarkMode();
  const guideStroke = dark ? "#6b93d6" : "#1b4db3";
  const pillBg = dark ? "#264b8c" : "#1b4db3";

  ctx.save();
  ctx.strokeStyle = guideStroke;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);

  if (guide.type === "heightLine") {
    const yCenter = Math.max(0, guide.y) + DEFAULT_RADIUS_M;
    const { cy } = worldToCanvas(0, yCenter, cssHeight, ppm, panX, panY);
    const clampedY = Math.max(12, Math.min(cssHeight - GROUND_OFFSET_Y, cy));

    ctx.beginPath();
    ctx.moveTo(ORIGIN_X, clampedY);
    ctx.lineTo(cssWidth - 12, clampedY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (guide.label) {
      drawPillTag(ctx, guide.label, cssWidth - 14, clampedY - 14, {
        bg: pillBg,
        fg: "#f4f4f5",
        align: "right",
        maxW: cssWidth
      });
    }
  } else if (guide.type === "stopLine") {
    const { cx, cy } = worldToCanvas(guide.x, 0, cssHeight, ppm, panX, panY);
    const topY = Math.max(24, cy - 72);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, topY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = guideStroke;
    ctx.fill();

    if (guide.label) {
      drawPillTag(ctx, guide.label, cx, topY - 14, {
        bg: pillBg,
        fg: "#f4f4f5",
        align: "center",
        maxW: cssWidth
      });
    }
  } else if (guide.type === "trajectory" && guide.points?.length > 1) {
    ctx.beginPath();
    guide.points.forEach((pt, idx) => {
      const { cx, cy } = worldToCanvas(pt.x, pt.y + DEFAULT_RADIUS_M, cssHeight, ppm, panX, panY);
      if (idx === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    const last = guide.points[guide.points.length - 1];
    const endPos = worldToCanvas(last.x, last.y + DEFAULT_RADIUS_M, cssHeight, ppm, panX, panY);
    if (guide.label) {
      drawPillTag(ctx, guide.label, endPos.cx, Math.max(20, endPos.cy - 20), {
        bg: pillBg,
        fg: "#f4f4f5",
        align: "center",
        maxW: cssWidth
      });
    }
  }

  ctx.restore();
}

/**
 * Draws a clean light-themed live telemetry chart.
 */
const CHART_PAD = { top: 24, right: 12, bottom: 22, left: 38 };

/**
 * Maps a client X pointer position on the telemetry chart canvas to the nearest frame index.
 */
export function getChartFrameIndexFromX(chartCanvas, clientX, frames) {
  if (!chartCanvas || !frames || frames.length < 2) return -1;
  const rect = chartCanvas.getBoundingClientRect();
  const w = chartCanvas.clientWidth || rect.width || 360;
  const plotW = Math.max(1, w - CHART_PAD.left - CHART_PAD.right);
  const localX = clientX - rect.left;
  const frac = Math.min(1, Math.max(0, (localX - CHART_PAD.left) / plotW));
  const lastT = (frames[frames.length - 1]?.time ?? 0) / 1000;
  const maxT = Math.max(lastT, 0.5);
  const targetMs = frac * maxT * 1000;

  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < frames.length; i++) {
    const dist = Math.abs((frames[i].time ?? 0) - targetMs);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function drawTelemetryChart(chartCanvas, frames, lesson, activeIndex = -1, ballIndex = 0, showGhost = false) {
  if (!chartCanvas) return;
  const dark = isDarkMode();
  const ctx = chartCanvas.getContext("2d");
  const w = chartCanvas.clientWidth || 360;
  const h = chartCanvas.clientHeight || 160;
  const dpr = window.devicePixelRatio || 1;

  if (chartCanvas.width !== Math.floor(w * dpr) || chartCanvas.height !== Math.floor(h * dpr)) {
    chartCanvas.width = Math.floor(w * dpr);
    chartCanvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = dark ? "#14161a" : "#ffffff";
  ctx.fillRect(0, 0, w, h);

  const pad = CHART_PAD;
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  ctx.strokeStyle = dark ? "#1e2128" : "#f3f2ed";
  ctx.lineWidth = 1;
  for (const frac of [0.25, 0.5, 0.75]) {
    const gy = pad.top + plotH * frac;
    ctx.beginPath();
    ctx.moveTo(pad.left, gy);
    ctx.lineTo(pad.left + plotW, gy);
    ctx.stroke();
  }

  ctx.strokeStyle = dark ? "#2e323b" : "#d4d1c8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, pad.top + plotH);
  ctx.lineTo(pad.left + plotW, pad.top + plotH);
  ctx.stroke();

  if (!frames || frames.length < 2) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Press Play to see the live graph", w / 2, h / 2);
    return;
  }

  const isEnergy = lesson === "workEnergy";
  const seriesA = [];
  const seriesB = [];
  const seriesC = [];
  const ghostSeriesA = [];
  const ghostSeriesB = [];
  const ghostSeriesC = [];
  const includeGhost = Boolean(showGhost) && frames.some((f) => Boolean(f.ghosts?.[ballIndex] ?? f.ghosts?.[0]));

  for (const frame of frames) {
    const obj = frame.objects?.[ballIndex] ?? frame.objects?.[0];
    const t = (frame.time ?? 0) / 1000;
    const tel = computeTelemetry(obj);
    if (isEnergy) {
      seriesA.push({ t, v: tel.pe });
      seriesB.push({ t, v: tel.ke });
      seriesC.push({ t, v: tel.totalE });
    } else {
      seriesA.push({ t, v: tel.height });
      seriesB.push({ t, v: tel.speed });
    }

    if (includeGhost) {
      const gObj = frame.ghosts?.[ballIndex] ?? frame.ghosts?.[0];
      if (gObj) {
        const gTel = computeTelemetry(gObj);
        if (isEnergy) {
          ghostSeriesA.push({ t, v: gTel.pe });
          ghostSeriesB.push({ t, v: gTel.ke });
          ghostSeriesC.push({ t, v: gTel.totalE });
        } else {
          ghostSeriesA.push({ t, v: gTel.height });
          ghostSeriesB.push({ t, v: gTel.speed });
        }
      }
    }
  }

  const maxT = Math.max(seriesA[seriesA.length - 1].t, 0.5);
  const allVals = [
    ...seriesA,
    ...seriesB,
    ...seriesC,
    ...ghostSeriesA,
    ...ghostSeriesB,
    ...ghostSeriesC
  ].map((p) => p.v);
  const maxV = Math.max(...allVals, 1) * 1.1;

  const toX = (t) => pad.left + (t / maxT) * plotW;
  const toY = (v) => pad.top + plotH - (v / maxV) * plotH;

  const plotLine = (pts, color, dashed = false, fillRgba = null, dashPattern = [4, 3], lineWidth = 2) => {
    if (pts.length === 0) return;
    if (fillRgba && pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(toX(pts[0].t), pad.top + plotH);
      pts.forEach((p) => ctx.lineTo(toX(p.t), toY(p.v)));
      ctx.lineTo(toX(pts[pts.length - 1].t), pad.top + plotH);
      ctx.closePath();
      ctx.fillStyle = fillRgba;
      ctx.fill();
    }

    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = toX(p.t);
      const y = toY(p.v);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (dashed) ctx.setLineDash(dashPattern);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  const lineGreen = dark ? "#3b9d5e" : "#15803d";
  const lineBlue = dark ? "#6b93d6" : "#1b4db3";
  const lineAmber = dark ? "#d97706" : "#b45309";
  const ghostGreen = dark ? "rgba(59, 157, 94, 0.55)" : "rgba(21, 128, 61, 0.45)";
  const ghostBlue = dark ? "rgba(107, 147, 214, 0.55)" : "rgba(27, 77, 179, 0.45)";
  const ghostAmber = dark ? "rgba(217, 119, 6, 0.55)" : "rgba(180, 83, 9, 0.45)";
  const ghostLegendColor = dark ? "#94a3b8" : "#64748b";

  if (isEnergy) {
    if (includeGhost) {
      plotLine(ghostSeriesC, ghostAmber, true, null, [3, 3], 1.5);
      plotLine(ghostSeriesA, ghostGreen, true, null, [3, 3], 1.5);
      plotLine(ghostSeriesB, ghostBlue, true, null, [3, 3], 1.5);
    }
    plotLine(seriesC, lineAmber, true);
    plotLine(seriesA, lineGreen, false, "rgba(21, 128, 61, 0.08)");
    plotLine(seriesB, lineBlue, false, "rgba(27, 77, 179, 0.08)");
    const legendItems = [
      { label: "PE (J)", color: lineGreen },
      { label: "KE (J)", color: lineBlue },
      { label: "Total", color: lineAmber }
    ];
    if (includeGhost) legendItems.push({ label: "Ghost", color: ghostLegendColor, dashed: true });
    drawChartLegend(ctx, w, legendItems);
  } else {
    if (includeGhost) {
      plotLine(ghostSeriesA, ghostGreen, true, null, [3, 3], 1.5);
      plotLine(ghostSeriesB, ghostBlue, true, null, [3, 3], 1.5);
    }
    plotLine(seriesA, lineGreen, false, "rgba(21, 128, 61, 0.08)");
    plotLine(seriesB, lineBlue, false, "rgba(27, 77, 179, 0.08)");
    const legendItems = [
      { label: "Height (m)", color: lineGreen },
      { label: "Speed (m/s)", color: lineBlue }
    ];
    if (includeGhost) legendItems.push({ label: "Ghost", color: ghostLegendColor, dashed: true });
    drawChartLegend(ctx, w, legendItems);
  }

  ctx.fillStyle = dark ? "#94a3b8" : "#64748b";
  ctx.font = "10px ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(maxV.toFixed(0), pad.left - 6, pad.top);
  ctx.fillText("0", pad.left - 6, pad.top + plotH);

  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(`${maxT.toFixed(2)}s`, pad.left + plotW, pad.top + plotH + 6);

  if (activeIndex >= 0 && activeIndex < frames.length) {
    const tActive = (frames[activeIndex].time ?? 0) / 1000;
    const xCur = toX(tActive);
    const cursorColor = dark ? "#f8fafc" : "#0f172a";
    ctx.strokeStyle = cursorColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xCur, pad.top);
    ctx.lineTo(xCur, pad.top + plotH);
    ctx.stroke();

    ctx.fillStyle = cursorColor;
    ctx.beginPath();
    ctx.arc(xCur, pad.top, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawChartLegend(ctx, width, items) {
  let x = width - 12;
  ctx.font = "600 10px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  const textColor = isDarkMode() ? "#cbd5e1" : "#334155";

  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    ctx.fillStyle = textColor;
    ctx.fillText(item.label, x, 11);
    const textW = ctx.measureText(item.label).width;
    ctx.fillStyle = item.color;
    if (item.dashed) {
      ctx.fillRect(x - textW - 14, 10, 4, 2);
      ctx.fillRect(x - textW - 8, 10, 4, 2);
    } else {
      ctx.fillRect(x - textW - 14, 7, 10, 7);
    }
    x -= textW + 22;
  }
}
