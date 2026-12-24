"""
Training, evaluation, and inference controller for Backend/models/ml_model.pkl.
Run directly (`python Backend/logic/controller.py`) to generate SI simulation datasets,
train per-lesson HistGradientBoostingRegressor surrogates, log honest held-out MAE/RMSE,
and save the model bundle to Backend/models/ml_model.pkl.
"""

from __future__ import annotations

import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.model_selection import train_test_split

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from logic.utils import (
    IN_DIST_BOUNDS,
    LESSON_METRICS,
    VALID_LESSONS,
    check_in_distribution,
    extract_features,
    simulate_outcome,
)

MODEL_PATH = BACKEND_DIR / "models" / "ml_model.pkl"

OBJECT_PROFILES = [
    {"mass": 7.0, "physRadius": 0.109, "dragCoeff": 0.47},     # Bowling
    {"mass": 0.62, "physRadius": 0.12, "dragCoeff": 0.50},     # Basketball
    {"mass": 0.058, "physRadius": 0.033, "dragCoeff": 0.55},   # Tennis
    {"mass": 0.0027, "physRadius": 0.02, "dragCoeff": 0.47},   # Ping-Pong
]


def _sample_object(rng: np.random.Generator) -> Tuple[float, float, float]:
    # 55% real object presets (so Bowling/Basketball/Tennis/Ping-Pong are super accurate),
    # 45% continuous log-uniform mass & physical radius for custom balls
    if rng.random() < 0.55:
        p = OBJECT_PROFILES[int(rng.integers(0, len(OBJECT_PROFILES)))]
        return p["mass"], p["physRadius"], p["dragCoeff"]
    mass = float(10.0 ** rng.uniform(np.log10(0.002), np.log10(10.0)))
    phys_radius = float(rng.uniform(0.018, 0.14))
    drag_coeff = float(rng.uniform(0.42, 0.58))
    return mass, phys_radius, drag_coeff


def _sample_env(rng: np.random.Generator) -> Tuple[float, bool, float, float]:
    # Mix Earth (9.8), Moon (1.62), Mars (3.72), Jupiter (24.79), and continuous gravity in [1.0, 25.0]
    r = rng.random()
    if r < 0.42:
        gravity, rho = 9.8, 1.225
    elif r < 0.55:
        gravity, rho = 3.72, 0.02
    elif r < 0.66:
        gravity, rho = 1.62, 0.0
    elif r < 0.76:
        gravity, rho = 24.79, 1.5
    else:
        gravity = float(rng.uniform(1.0, 25.0))
        rho = float(rng.uniform(0.0, 2.0))

    air_drag = bool(rng.random() < 0.65)
    wind_x = float(rng.uniform(-15.0, 15.0)) if (air_drag and rho > 0.0 and rng.random() < 0.65) else 0.0
    return gravity, air_drag, rho, wind_x


def sample_lesson_params(lesson: str, rng: np.random.Generator) -> Dict[str, Any]:
    mass, phys_radius, drag_coeff = _sample_object(rng)
    gravity, air_drag, rho, wind_x = _sample_env(rng)

    base = {
        "initX": 0.0,
        "mass": mass,
        "physRadius": phys_radius,
        "dragCoeff": drag_coeff,
        "gravity": gravity,
        "airDrag": air_drag,
        "airDensity": rho,
        "windX": wind_x,
    }

    if lesson == "freefall":
        return {
            **base,
            "initHeight": float(rng.uniform(0.0, 50.0)),
            "initVel": float(rng.uniform(-25.0, 25.0)) if rng.random() < 0.6 else 0.0,
            "restitution": float(rng.uniform(0.0, 1.0)),
        }

    if lesson == "kinematics":
        return {
            **base,
            "initY": float(rng.uniform(0.0, 30.0)) if rng.random() < 0.55 else 0.0,
            "initVelX": float(rng.uniform(-20.0, 25.0)),
            "initVelY": float(rng.uniform(-15.0, 25.0)),
            "accelX": float(rng.uniform(-10.0, 10.0)) if rng.random() < 0.25 else 0.0,
            "accelY": -gravity,
        }

    if lesson == "forces":
        if rng.random() < 0.35:
            f_mass = mass if mass >= 0.15 else float(rng.uniform(0.3, 10.0))
        else:
            f_mass = float(10.0 ** rng.uniform(np.log10(0.2), np.log10(10.0)))
        return {
            **base,
            "mass": f_mass,
            "initY": float(rng.uniform(0.0, 30.0)) if rng.random() < 0.4 else 0.0,
            "force": float(rng.uniform(0.5, 40.0)),
            "angle": float(rng.uniform(-90.0, 90.0)),
            "initVelX": float(rng.uniform(-15.0, 15.0)) if rng.random() < 0.4 else 0.0,
            "initVelY": float(rng.uniform(-15.0, 15.0)) if rng.random() < 0.4 else 0.0,
            "useGravity": True,
        }

    if lesson == "friction":
        return {
            **base,
            "initY": float(rng.uniform(0.0, 30.0)) if rng.random() < 0.3 else 0.0,
            "initVelX": float(rng.uniform(0.0, 25.0)),
            "friction": float(rng.uniform(0.05, 1.5)),
        }

    # workEnergy
    return {
        **base,
        "initHeight": float(rng.uniform(0.0, 50.0)),
        "initVelX": float(rng.uniform(-15.0, 15.0)) if rng.random() < 0.45 else 0.0,
        "restitution": float(rng.uniform(0.0, 1.0)),
    }


def train_and_save_models(
    samples_per_lesson: int = 3600, seed: int = 42, save_path: Path = MODEL_PATH
) -> Dict[str, Any]:
    rng = np.random.default_rng(seed)
    t0 = time.perf_counter()

    bundle: Dict[str, Any] = {
        "version": "1.0.0",
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "seed": seed,
        "samplesPerLesson": samples_per_lesson,
        "inDistBounds": IN_DIST_BOUNDS,
        "lessons": {},
    }

    for lesson in VALID_LESSONS:
        t_lesson = time.perf_counter()
        target_samples = int(samples_per_lesson * (1.8 if lesson in ("forces", "friction") else 1.0))
        X_list: List[List[float]] = []
        y_dx: List[float] = []
        y_dy: List[float] = []

        max_dist = 2500.0 if lesson == "forces" else 400.0
        for _ in range(target_samples):
            p = sample_lesson_params(lesson, rng)
            dx, out_y = simulate_outcome(lesson, p)
            # Filter extreme runaway trajectories (> 2500m in forces, > 400m elsewhere)
            if abs(dx) > max_dist or abs(out_y) > max_dist or not (np.isfinite(dx) and np.isfinite(out_y)):
                continue
            X_list.append(extract_features(lesson, p))
            y_dx.append(dx)
            y_dy.append(out_y)

        X = np.asarray(X_list, dtype=np.float64)
        yx = np.asarray(y_dx, dtype=np.float64)
        yy = np.asarray(y_dy, dtype=np.float64)

        idx = np.arange(len(X))
        train_idx, val_idx = train_test_split(idx, test_size=0.2, random_state=seed)

        max_iter = 500 if lesson in ("forces", "friction") else 350
        max_depth = 10 if lesson in ("forces", "friction") else 8
        min_leaf = 8 if lesson in ("forces", "friction") else 12

        model_x = HistGradientBoostingRegressor(
            max_iter=max_iter, max_depth=max_depth, learning_rate=0.05, min_samples_leaf=min_leaf, random_state=seed
        )
        model_x.fit(X[train_idx], yx[train_idx])
        pred_x = model_x.predict(X[val_idx])
        mae_x = float(mean_absolute_error(yx[val_idx], pred_x))
        rmse_x = float(root_mean_squared_error(yx[val_idx], pred_x))

        predict_y = lesson in ("freefall", "workEnergy", "forces")
        if predict_y:
            model_y = HistGradientBoostingRegressor(
                max_iter=max_iter, max_depth=max_depth, learning_rate=0.05, min_samples_leaf=min_leaf, random_state=seed
            )
            model_y.fit(X[train_idx], yy[train_idx])
            pred_y = model_y.predict(X[val_idx])
            mae_y = float(mean_absolute_error(yy[val_idx], pred_y))
            rmse_y = float(root_mean_squared_error(yy[val_idx], pred_y))
            dist_err = np.hypot(yx[val_idx] - pred_x, yy[val_idx] - pred_y)
        else:
            model_y = None
            mae_y = 0.0
            rmse_y = 0.0
            dist_err = np.abs(yx[val_idx] - pred_x)

        mean_dist_mae = float(np.mean(dist_err))
        dist_rmse = float(np.sqrt(np.mean(dist_err ** 2)))
        elapsed = time.perf_counter() - t_lesson

        bundle["lessons"][lesson] = {
            "model_x": model_x,
            "model_y": model_y,
            "metricLabel": LESSON_METRICS[lesson],
            "trainCount": int(len(train_idx)),
            "valCount": int(len(val_idx)),
            "metrics": {
                "maeMeters": round(mean_dist_mae, 4),
                "rmseMeters": round(dist_rmse, 4),
                "maeX": round(mae_x, 4),
                "rmseX": round(rmse_x, 4),
                "maeY": round(mae_y, 4),
                "rmseY": round(rmse_y, 4),
            },
        }
        print(
            f"[{lesson:10s}] n={len(X):4d} | val MAE={mean_dist_mae:.3f} m | RMSE={dist_rmse:.3f} m ({elapsed:.1f}s)"
        )

    save_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, save_path, compress=3)
    print(f"Saved model bundle to {save_path} in {time.perf_counter() - t0:.1f}s")
    return bundle


_CACHED_BUNDLE: Dict[str, Any] | None = None


def load_model_bundle(path: Path = MODEL_PATH) -> Dict[str, Any]:
    global _CACHED_BUNDLE
    if _CACHED_BUNDLE is None:
        if not path.exists() or path.stat().st_size == 0:
            raise FileNotFoundError(f"Trained model not found at {path}. Run Backend/logic/controller.py first.")
        _CACHED_BUNDLE = joblib.load(path)
    return _CACHED_BUNDLE


def predict_lesson_outcome(lesson: str, params: Dict[str, Any]) -> Dict[str, Any]:
    if lesson not in VALID_LESSONS:
        raise ValueError(f"Unsupported lesson '{lesson}'. Expected one of {VALID_LESSONS}.")

    bundle = load_model_bundle()
    entry = bundle["lessons"][lesson]

    features = np.asarray([extract_features(lesson, params)], dtype=np.float64)
    init_x = float(params.get("initX", 0.0))

    pred_dx = float(entry["model_x"].predict(features)[0])
    pred_x = init_x + pred_dx
    if entry["model_y"] is not None:
        pred_y = max(0.0, float(entry["model_y"].predict(features)[0]))
    else:
        pred_y = 0.0

    in_dist, ood_reasons = check_in_distribution(lesson, params)
    metrics = entry["metrics"]

    return {
        "lesson": lesson,
        "metricLabel": entry["metricLabel"],
        "predictedX": round(pred_x, 3),
        "predictedY": round(pred_y, 3),
        "inDistribution": in_dist,
        "oodReasons": ood_reasons,
        "modelMaeMeters": metrics["maeMeters"],
        "modelRmseMeters": metrics["rmseMeters"],
        "modelVersion": bundle["version"],
    }


def get_model_summary() -> Dict[str, Any]:
    bundle = load_model_bundle()
    return {
        "version": bundle["version"],
        "trainedAt": bundle["trainedAt"],
        "lessons": {
            lesson: {
                "metricLabel": data["metricLabel"],
                "trainCount": data["trainCount"],
                "valCount": data["valCount"],
                **data["metrics"],
            }
            for lesson, data in bundle["lessons"].items()
        },
    }


def solve_challenge_with_ml(
    lesson: str,
    base_params: Dict[str, Any],
    tune_field: str,
    min_val: float,
    max_val: float,
    step: float,
    target_x: float,
    target_y: float,
) -> Dict[str, Any]:
    """
    Uses ONLY the trained ml_model.pkl (batched vectorized inference, no physics solver)
    to search candidate slider values and pick the model's best attempt at hitting (target_x, target_y).
    """
    if lesson not in VALID_LESSONS:
        raise ValueError(f"Unsupported lesson '{lesson}'.")

    bundle = load_model_bundle()
    entry = bundle["lessons"][lesson]
    init_x = float(base_params.get("initX", 0.0))

    candidates: List[Dict[str, float]] = []
    if lesson == "forces":
        # Search compact 2D grid of (force, angle)
        forces = np.linspace(max(2.0, min_val), min(36.0, max_val), 18)
        angles = np.linspace(25.0, 75.0, 11)
        for f_val in forces:
            for a_val in angles:
                candidates.append({"force": round(float(f_val) * 2) / 2, "angle": round(float(a_val))})
    else:
        safe_step = max(1e-4, float(step))
        n_pts = min(61, max(11, int(round((max_val - min_val) / safe_step)) + 1))
        grid = np.linspace(float(min_val), float(max_val), n_pts)
        for val in grid:
            snapped = round(float(val) / safe_step) * safe_step
            snapped = max(float(min_val), min(float(max_val), snapped))
            candidates.append({tune_field: round(snapped, 4)})

    feature_rows = [extract_features(lesson, {**base_params, **cand}) for cand in candidates]
    X = np.asarray(feature_rows, dtype=np.float64)

    pred_xs = init_x + entry["model_x"].predict(X)
    if entry["model_y"] is not None:
        pred_ys = np.maximum(0.0, entry["model_y"].predict(X))
    else:
        pred_ys = np.zeros_like(pred_xs)

    tx = float(target_x)
    ty = float(target_y)
    if lesson == "forces" and ty > 0.5:
        # Forces Challenge checks closest approach along the trajectory from start -> predicted endpoint
        init_y = float(base_params.get("initY", 0.0))
        seg_x = pred_xs - init_x
        seg_y = pred_ys - init_y
        seg_len_sq = np.maximum(1e-6, seg_x * seg_x + seg_y * seg_y)
        to_tx = tx - init_x
        to_ty = ty - init_y
        proj = np.clip((to_tx * seg_x + to_ty * seg_y) / seg_len_sq, 0.0, 1.0)
        closest_x = init_x + proj * seg_x
        closest_y = init_y + proj * seg_y
        dists = np.hypot(closest_x - tx, closest_y - ty)
    else:
        dists = np.hypot(pred_xs - tx, pred_ys - ty)
    best_idx = int(np.argmin(dists))

    return {
        "lesson": lesson,
        "chosenParams": candidates[best_idx],
        "predictedX": round(float(pred_xs[best_idx]), 3),
        "predictedY": round(float(pred_ys[best_idx]), 3),
        "estimatedErrorM": round(float(dists[best_idx]), 3),
        "modelMaeMeters": entry["metrics"]["maeMeters"],
    }


if __name__ == "__main__":
    n = int(os.environ.get("SAMPLES_PER_LESSON", "2400"))
    train_and_save_models(samples_per_lesson=n)
