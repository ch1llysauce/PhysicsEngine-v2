/**
 * Backend HTTP client for PhysicsEngine-v2 (Phase 3: ML Surrogate & Scene Persistence).
 * Fails gracefully when Backend/app.py is offline so the pure-JS simulator keeps working.
 */

const DEFAULT_API_BASE = "http://127.0.0.1:5000";
const REQUEST_TIMEOUT_MS = 2500;

export function getApiBaseUrl() {
  try {
    const custom = localStorage.getItem("physicsApiUrl");
    if (custom && /^https?:\/\//i.test(custom)) {
      return custom.replace(/\/+$/, "");
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_API_BASE;
}

async function fetchJson(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${getApiBaseUrl()}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {})
      },
      signal: controller.signal
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, offline: false, status: res.status, error: data?.error || `HTTP ${res.status}`, data };
    }
    return { ok: true, offline: false, status: res.status, data };
  } catch (err) {
    return { ok: false, offline: true, status: 0, error: err?.message || "Backend unreachable", data: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth() {
  const res = await fetchJson("/health", { method: "GET", timeoutMs: 1800 });
  if (!res.ok) {
    return { online: false, modelLoaded: false, model: null, error: res.error };
  }
  return {
    online: true,
    modelLoaded: Boolean(res.data?.modelLoaded),
    model: res.data?.model ?? null,
    error: null
  };
}

export async function requestMlPrediction(lesson, params) {
  const res = await fetchJson("/predict", {
    method: "POST",
    body: JSON.stringify({ lesson, params })
  });
  if (!res.ok) {
    return { ok: false, offline: res.offline, error: res.error, prediction: null };
  }
  return { ok: true, offline: false, error: null, prediction: res.data };
}

export async function requestMlChallengeSolve(payload) {
  const res = await fetchJson("/solve-challenge", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    return { ok: false, offline: res.offline, error: res.error, solution: null };
  }
  return { ok: true, offline: false, error: null, solution: res.data };
}

export async function fetchSavedScenes() {
  const res = await fetchJson("/scenes", { method: "GET" });
  if (!res.ok) {
    return { ok: false, offline: res.offline, scenes: [], error: res.error };
  }
  return { ok: true, offline: false, scenes: res.data?.scenes ?? [], error: null };
}

export async function saveSceneToBackend(name, state) {
  const res = await fetchJson("/scenes", {
    method: "POST",
    body: JSON.stringify({ name, state })
  });
  if (!res.ok) {
    return { ok: false, offline: res.offline, scene: null, error: res.error };
  }
  return { ok: true, offline: false, scene: res.data?.scene ?? null, error: null };
}

export async function deleteSavedScene(sceneId) {
  const res = await fetchJson(`/scenes/${encodeURIComponent(sceneId)}`, { method: "DELETE" });
  return { ok: res.ok, offline: res.offline, error: res.error };
}
