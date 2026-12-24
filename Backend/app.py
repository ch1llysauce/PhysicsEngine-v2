"""
Local Flask REST API for PhysicsEngine-v2 (Phase 3: ML Surrogate & Scene Persistence).
Run: python Backend/app.py (defaults to http://127.0.0.1:5000)
"""

from __future__ import annotations

import json
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

from flask import Flask, jsonify, request
from flask_cors import CORS

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from logic.controller import (
    get_model_summary,
    load_model_bundle,
    predict_lesson_outcome,
    solve_challenge_with_ml,
)
from logic.utils import VALID_LESSONS

SCENES_FILE = BACKEND_DIR / "data" / "saved_scene.json"
MAX_SCENES = 50

app = Flask(__name__)

# Allow localhost dev origins, Vercel preview/prod domains, and any custom ALLOWED_ORIGINS env entries
_allowed_origins: List[str] = [
    r"^http://localhost(:\d+)?$",
    r"^http://127\.0\.0\.1(:\d+)?$",
    r"^https://[a-zA-Z0-9.-]+\.vercel\.app$",
]
_extra_origins = os.environ.get("ALLOWED_ORIGINS", "")
for _origin in _extra_origins.split(","):
    _cleaned = _origin.strip().rstrip("/")
    if _cleaned:
        _allowed_origins.append(_cleaned)

CORS(
    app,
    resources={r"/*": {"origins": _allowed_origins}},
)

# Preload model at import time so WSGI workers (e.g., gunicorn) serve /predict immediately
try:
    load_model_bundle()
except FileNotFoundError as exc:
    print(f"Warning: {exc}")


def _read_scenes() -> List[Dict[str, Any]]:
    if not SCENES_FILE.exists() or SCENES_FILE.stat().st_size == 0:
        return []
    try:
        data = json.loads(SCENES_FILE.read_text(encoding="utf-8"))
        scenes = data.get("scenes", []) if isinstance(data, dict) else []
        return scenes if isinstance(scenes, list) else []
    except (json.JSONDecodeError, OSError):
        return []


def _write_scenes(scenes: List[Dict[str, Any]]) -> None:
    SCENES_FILE.parent.mkdir(parents=True, exist_ok=True)
    SCENES_FILE.write_text(
        json.dumps({"scenes": scenes}, indent=2),
        encoding="utf-8",
    )


@app.get("/")
def index():
    return jsonify(
        {
            "service": "PhysicsEngine-v2 ML Surrogate API",
            "status": "running",
            "endpoints": {
                "health": "GET /health",
                "predict": "POST /predict",
                "solveChallenge": "POST /solve-challenge",
                "scenes": "GET / POST / DELETE /scenes",
            },
        }
    ), 200


@app.get("/health")
@app.get("/status")
def health():
    try:
        summary = get_model_summary()
        return jsonify({"status": "ok", "modelLoaded": True, "model": summary}), 200
    except FileNotFoundError as exc:
        return jsonify({"status": "degraded", "modelLoaded": False, "error": str(exc)}), 503


@app.post("/predict")
def predict():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object."}), 400

    lesson = payload.get("lesson")
    params = payload.get("params")
    if lesson not in VALID_LESSONS:
        return jsonify({"error": f"Invalid lesson '{lesson}'. Must be one of {list(VALID_LESSONS)}."}), 400
    if not isinstance(params, dict):
        return jsonify({"error": "'params' must be a JSON object of SI parameters."}), 400

    try:
        result = predict_lesson_outcome(lesson, params)
        return jsonify(result), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 503
    except (ValueError, TypeError) as exc:
        return jsonify({"error": f"Invalid numeric parameter: {exc}"}), 400


@app.post("/solve-challenge")
def solve_challenge():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object."}), 400

    lesson = payload.get("lesson")
    base_params = payload.get("baseParams")
    tune_field = payload.get("tuneField")
    if lesson not in VALID_LESSONS:
        return jsonify({"error": f"Invalid lesson '{lesson}'."}), 400
    if not isinstance(base_params, dict) or not isinstance(tune_field, str):
        return jsonify({"error": "'baseParams' (object) and 'tuneField' (string) are required."}), 400

    try:
        result = solve_challenge_with_ml(
            lesson=lesson,
            base_params=base_params,
            tune_field=tune_field,
            min_val=float(payload.get("minVal", 0.0)),
            max_val=float(payload.get("maxVal", 1.0)),
            step=float(payload.get("step", 0.05)),
            target_x=float(payload.get("targetX", 0.0)),
            target_y=float(payload.get("targetY", 0.0)),
        )
        return jsonify(result), 200
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 503
    except (ValueError, TypeError) as exc:
        return jsonify({"error": f"Invalid challenge payload: {exc}"}), 400


@app.get("/scenes")
def list_scenes():
    return jsonify({"scenes": _read_scenes()}), 200


@app.post("/scenes")
def save_scene():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Request body must be a JSON object."}), 400

    name = str(payload.get("name", "")).strip()
    state = payload.get("state")
    if not name or len(name) > 80:
        return jsonify({"error": "Scene 'name' is required (1 to 80 characters)."}), 400
    if not isinstance(state, dict) or state.get("lesson") not in VALID_LESSONS:
        return jsonify({"error": "Valid experiment 'state' with 'lesson' is required."}), 400

    scenes = _read_scenes()
    scene_entry = {
        "id": uuid.uuid4().hex[:10],
        "name": name,
        "lesson": state["lesson"],
        "savedAt": datetime.now(timezone.utc).isoformat(),
        "state": state,
    }
    scenes.insert(0, scene_entry)
    scenes = scenes[:MAX_SCENES]
    _write_scenes(scenes)
    return jsonify({"scene": scene_entry, "count": len(scenes)}), 201


@app.delete("/scenes/<scene_id>")
def delete_scene(scene_id: str):
    scenes = _read_scenes()
    kept = [s for s in scenes if s.get("id") != scene_id]
    if len(kept) == len(scenes):
        return jsonify({"error": f"Scene '{scene_id}' not found."}), 404
    _write_scenes(kept)
    return jsonify({"deleted": scene_id, "count": len(kept)}), 200


if __name__ == "__main__":
    default_host = "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1"
    host = os.environ.get("PHYSICS_API_HOST", default_host)
    port = int(os.environ.get("PORT", os.environ.get("PHYSICS_API_PORT", "5000")))
    app.run(host=host, port=port, debug=False)
