import { computeTelemetry } from "./physics.js";
import { showAppAlert } from "./ui.js";

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadJson(recordedFrames, currentLesson) {
  if (!recordedFrames || recordedFrames.length === 0) return;
  triggerDownload(
    new Blob([JSON.stringify(recordedFrames, null, 2)], { type: "application/json" }),
    `${currentLesson || "sim"}-replay.json`
  );
}

export function downloadCsv(recordedFrames, currentLesson) {
  if (!recordedFrames || recordedFrames.length === 0) return;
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
  triggerDownload(
    new Blob([[header, ...rows].join("\n")], { type: "text/csv" }),
    `${currentLesson || "sim"}-telemetry.csv`
  );
}

export function startWebmExport({
  canvas,
  recordedFrames,
  currentLesson,
  replaySpeed,
  buttonEl,
  onBegin,
  onFrame,
  onEnd
}) {
  if (!recordedFrames || recordedFrames.length === 0) return false;
  if (!canvas?.captureStream || typeof MediaRecorder === "undefined") {
    showAppAlert({
      title: "Video Export Unavailable",
      message: "WebM video export is not supported in this browser. Try JSON or CSV export instead."
    });
    return false;
  }

  const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const supportedMime =
    typeof MediaRecorder.isTypeSupported === "function"
      ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m))
      : "video/webm";

  if (!supportedMime) {
    showAppAlert({
      title: "Video Export Unavailable",
      message: "WebM video export is not supported in this browser. Try JSON or CSV export instead."
    });
    return false;
  }

  const prevLabel = buttonEl?.textContent ?? "Video (.webm)";
  if (buttonEl) {
    buttonEl.disabled = true;
    buttonEl.textContent = "Exporting...";
  }

  onBegin?.();

  let active = true;
  const finishExport = (shouldDownload, chunks) => {
    if (!active) return;
    active = false;
    onEnd?.();
    if (buttonEl) {
      buttonEl.disabled = false;
      buttonEl.textContent = prevLabel;
    }
    if (shouldDownload && chunks.length > 0) {
      triggerDownload(
        new Blob(chunks, { type: "video/webm" }),
        `${currentLesson || "sim"}-replay.webm`
      );
    }
  };

  let recorder;
  const chunks = [];
  try {
    const stream = canvas.captureStream(60);
    recorder = new MediaRecorder(stream, { mimeType: supportedMime });
  } catch {
    finishExport(false, chunks);
    showAppAlert({
      title: "Video Export Unavailable",
      message: "Could not start WebM video recording in this browser. Try JSON or CSV export instead."
    });
    return false;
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
    if (!active) return;
    if (!startTs) startTs = ts;
    const elapsed = (ts - startTs) * replaySpeed;
    while (idx < recordedFrames.length - 1 && recordedFrames[idx + 1].time <= elapsed) {
      idx++;
    }
    onFrame?.(recordedFrames[idx]);
    if (idx < recordedFrames.length - 1) {
      requestAnimationFrame(renderExportFrame);
    } else {
      setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 120);
    }
  };
  requestAnimationFrame(renderExportFrame);
  return true;
}

/**
 * Encodes an experiment snapshot (lesson, environment, and ball spawn params)
 * into a URL-safe base64 token for shareable links.
 */
export function encodeExperimentState(state) {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Decodes an experiment token back into a validated state object, or null if invalid.
 */
export function decodeExperimentState(token) {
  if (!token || typeof token !== "string" || token.length > 8000) return null;
  try {
    let b64 = token.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) b64 += "=";
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== "object" || typeof parsed.lesson !== "string") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildShareUrl(state, currentHref = window.location.href) {
  const url = new URL(currentHref);
  url.searchParams.set("exp", encodeExperimentState(state));
  return url.toString();
}

export function readExperimentFromSearch(search = window.location.search) {
  const params = new URLSearchParams(search);
  const token = params.get("exp");
  return token ? decodeExperimentState(token) : null;
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
