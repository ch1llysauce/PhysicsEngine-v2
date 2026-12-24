/**
 * Backend HTTP client for PhysicsEngine-v2 (Phase 3: ML Surrogate & Scene Persistence).
 * Fails gracefully when Backend/app.py is offline so the pure-JS simulator keeps working.
 */

import { PHYSICS_CONFIG } from "./config.js";

const LOCAL_API_BASE = "http://127.0.0.1:5000";
const LOCAL_TIMEOUT_MS = 2500;
const CLOUD_TIMEOUT_MS = 45000;

function isLocalFrontendHost() {
  try {
    const proto = window?.location?.protocol || "";
    const host = window?.location?.hostname || "";
    return proto === "file:" || host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "";
  } catch {
    return true;
  }
}

export function getApiBaseUrl() {
  try {
    const params = new URLSearchParams(window?.location?.search || "");
    const paramUrl = params.get("api");
    if (paramUrl && /^https?:\/\//i.test(paramUrl)) {
      const cleaned = paramUrl.replace(/\/+$/, "");
      localStorage.setItem("physicsApiUrl", cleaned);
      return cleaned;
    }
    const custom = localStorage.getItem("physicsApiUrl");
    if (custom && /^https?:\/\//i.test(custom)) {
      return custom.replace(/\/+$/, "");
    }
  } catch {
    // Ignore storage or URL errors
  }

  const configured = (PHYSICS_CONFIG?.mlApiUrl || "").trim().replace(/\/+$/, "");
  if (!isLocalFrontendHost() && configured && (/^https?:\/\//i.test(configured) || configured.startsWith("/"))) {
    return configured;
  }
  if (isLocalFrontendHost() && configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  return isLocalFrontendHost() ? LOCAL_API_BASE : "";
}

async function fetchJson(path, options = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return { ok: false, offline: true, status: 0, error: "Cloud ML URL not configured", data: null };
  }

  const isLocalApi = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(baseUrl);
  const defaultTimeout = isLocalApi ? LOCAL_TIMEOUT_MS : CLOUD_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? defaultTimeout);
  const headers = { ...(options.headers ?? {}) };
  if (options.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: controller.signal
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, offline: false, status: res.status, error: data?.error || `HTTP ${res.status}`, data };
    }
    return { ok: true, offline: false, status: res.status, data };
  } catch (err) {
    const msg = err?.name === "AbortError" ? "Request timed out" : (err?.message || "Backend unreachable");
    console.warn(`[PhysicsEngine ML] ${baseUrl}${path} failed:`, msg);
    return { ok: false, offline: true, status: 0, error: msg, data: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth() {
  const isLocalApi = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(getApiBaseUrl());
  const res = await fetchJson("/status", { method: "GET", timeoutMs: isLocalApi ? 1800 : CLOUD_TIMEOUT_MS });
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
