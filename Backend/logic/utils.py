"""
SI-unit 2D physics mirror of Frontend/physics.js, feature extraction,
and In-Distribution / Out-of-Distribution (OOD) validation helpers.
All units are strictly SI (m, s, m/s, m/s^2, kg, N, kg/m^3).
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple

FIXED_DT = 1.0 / 120.0
DEFAULT_RADIUS_M = 0.75

VALID_LESSONS = ("freefall", "kinematics", "forces", "friction", "workEnergy")

# Explicit training bounds aligned with simulator sliders, planet presets, and built-in demos.
IN_DIST_BOUNDS: Dict[str, Tuple[float, float, str]] = {
    "initHeight": (0.0, 50.0, "m"),
    "initY": (0.0, 30.0, "m"),
    "initVel": (-25.0, 25.0, "m/s"),
    "initVelX": (-20.0, 25.0, "m/s"),
    "initVelY": (-15.0, 25.0, "m/s"),
    "gravity": (1.0, 25.0, "m/s²"),
    "accelX": (-10.0, 10.0, "m/s²"),
    "accelY": (-25.0, -1.0, "m/s²"),
    "restitution": (0.0, 1.0, "e"),
    "friction": (0.05, 1.5, "μ"),
    "mass": (0.002, 10.0, "kg"),
    "force": (0.5, 40.0, "N"),
    "angle": (-90.0, 90.0, "°"),
    "airDensity": (0.0, 2.0, "kg/m³"),
    "windX": (-15.0, 15.0, "m/s"),
}

LESSON_METRICS: Dict[str, str] = {
    "freefall": "1st Bounce Peak",
    "kinematics": "First Impact Point",
    "forces": "Final Position",
    "friction": "Stopping Point",
    "workEnergy": "1st Bounce Peak",
}


def clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


def compute_air_drag_force(
    obj: Dict[str, Any], vx: float, vy: float
) -> Tuple[float, float]:
    if not obj["airDrag"] or obj["airDensity"] <= 0.0:
        return 0.0, 0.0
    area = math.pi * obj["physRadius"] * obj["physRadius"]
    rel_vx = vx - obj["windX"]
    rel_vy = vy
    rel_speed = math.hypot(rel_vx, rel_vy)
    k = 0.5 * obj["airDensity"] * obj["dragCoeff"] * area
    return -k * rel_speed * rel_vx, -k * rel_speed * rel_vy


def compute_acceleration(
    obj: Dict[str, Any], lesson: str, vx: float, vy: float
) -> Tuple[float, float]:
    gravity = obj["gravity"]
    friction = obj["friction"]
    mass = max(obj["mass"], 0.001)
    resting = obj["restingOnGround"]

    ax = 0.0
    ay = 0.0

    if lesson in ("freefall", "workEnergy"):
        if not resting:
            ay = -gravity
    elif lesson == "kinematics":
        if resting:
            ax = 0.0
            ay = max(0.0, obj["accelY"])
        else:
            ax = obj["accelX"]
            ay = obj["accelY"]
    elif lesson == "forces":
        rad = math.radians(obj["angleDeg"])
        ax = (obj["force"] * math.cos(rad)) / mass
        ay = (obj["force"] * math.sin(rad)) / mass
        if obj["useGravity"]:
            ay -= gravity
        if resting and ay < 0.0:
            ay = 0.0
    elif lesson == "friction":
        on_ground = (obj["y"] - obj["radius"] <= 0.005) and (abs(vy) < 0.05)
        if not on_ground:
            ay = -gravity
        elif abs(vx) > 1e-4:
            ax = -math.copysign(friction * gravity, vx)

    if obj["airDrag"] and not resting:
        fx, fy = compute_air_drag_force(obj, vx, vy)
        allow_h = (lesson != "freefall") or (abs(obj["windX"]) > 1e-4)
        if allow_h:
            ax += fx / mass
        ay += fy / mass

    return ax, ay


def simulate_outcome(lesson: str, params: Dict[str, Any]) -> Tuple[float, float]:
    """
    Runs a single-object SI simulation matching Frontend/physics.js + main.js auto-finish
    and returns the physical outcome relative to initX: (delta_x_m, outcome_y_m).
    """
    radius = DEFAULT_RADIUS_M
    init_x = float(params.get("initX", 0.0))
    raw_y = float(params.get("initHeight", params.get("initY", 0.0)))
    y0 = max(radius, raw_y + radius)

    accel_y = float(params.get("accelY", -9.8))
    if lesson == "kinematics" and "gravity" not in params:
        gravity = max(0.1, abs(accel_y))
    else:
        gravity = max(0.1, float(params.get("gravity", 9.8)))

    air_drag = bool(params.get("airDrag", False))
    air_density = max(0.0, float(params.get("airDensity", 1.225))) if air_drag else 0.0
    wind_x = float(params.get("windX", 0.0)) if air_drag else 0.0

    vx0 = 0.0 if lesson == "freefall" else float(params.get("initVelX", 0.0))
    vy0 = float(params.get("initVel", 0.0)) if lesson == "freefall" else float(params.get("initVelY", 0.0))

    obj: Dict[str, Any] = {
        "x": init_x,
        "y": y0,
        "vx": vx0,
        "vy": vy0,
        "radius": radius,
        "physRadius": max(0.005, float(params.get("physRadius", 0.1))),
        "mass": max(0.001, float(params.get("mass", 1.0))),
        "gravity": gravity,
        "restitution": clamp(float(params.get("restitution", 0.8)), 0.0, 1.0),
        "friction": max(0.0, float(params.get("friction", 0.5))),
        "force": float(params.get("force", 15.0)),
        "angleDeg": float(params.get("angle", 35.0)),
        "useGravity": bool(params.get("useGravity", True)),
        "accelX": float(params.get("accelX", 0.0)),
        "accelY": accel_y,
        "airDrag": air_drag,
        "airDensity": air_density,
        "dragCoeff": max(0.0, float(params.get("dragCoeff", 0.47))),
        "windX": wind_x,
        "restingOnGround": False,
        "firstImpactX": None,
        "firstImpactTime": None,
        "postImpactMaxY": 0.0,
        "postImpactPeakX": init_x,
    }

    max_time = 15.0 if lesson in ("kinematics", "forces") else 25.0
    max_steps = int(max_time / FIXED_DT)
    coast_start: float | None = None
    sim_time = 0.0

    for _ in range(max_steps):
        sim_time += FIXED_DT
        if lesson == "freefall" and (not air_drag or abs(wind_x) < 1e-4):
            obj["vx"] = 0.0

        ax0, ay0 = compute_acceleration(obj, lesson, obj["vx"], obj["vy"])

        if lesson == "friction":
            on_ground = (obj["y"] - radius <= 0.005) and (abs(obj["vy"]) < 0.05)
            if on_ground and abs(obj["vx"]) > 0.0:
                f_acc = obj["friction"] * obj["gravity"]
                if abs(obj["vx"]) <= f_acc * FIXED_DT and (not air_drag or abs(wind_x) < 1e-4):
                    obj["vx"] = 0.0
                    ax0 = 0.0

        obj["x"] += obj["vx"] * FIXED_DT + 0.5 * ax0 * FIXED_DT * FIXED_DT
        obj["y"] += obj["vy"] * FIXED_DT + 0.5 * ay0 * FIXED_DT * FIXED_DT

        pred_vx = obj["vx"] + ax0 * FIXED_DT if air_drag else obj["vx"]
        pred_vy = obj["vy"] + ay0 * FIXED_DT if air_drag else obj["vy"]
        ax1, ay1 = compute_acceleration(obj, lesson, pred_vx, pred_vy)
        obj["vx"] += 0.5 * (ax0 + ax1) * FIXED_DT
        obj["vy"] += 0.5 * (ay0 + ay1) * FIXED_DT

        clearance = max(0.0, obj["y"] - radius)
        if obj["firstImpactTime"] is not None and clearance > obj["postImpactMaxY"]:
            obj["postImpactMaxY"] = clearance
            obj["postImpactPeakX"] = obj["x"]

        # Ground collision matching Frontend/physics.js
        if obj["y"] - radius <= 0.0:
            if lesson != "kinematics" or obj["vy"] < 0.0:
                pen = radius - obj["y"]
                obj["y"] = radius
                if obj["vy"] < 0.0:
                    if obj["firstImpactX"] is None:
                        obj["firstImpactX"] = obj["x"]
                        obj["firstImpactTime"] = sim_time
                    rest = 0.2 if lesson == "friction" else (0.25 if lesson == "kinematics" else obj["restitution"])
                    _, ay_g = compute_acceleration(obj, lesson, obj["vx"], obj["vy"])
                    vy_imp = -math.sqrt(max(0.0, obj["vy"] * obj["vy"] + 2.0 * ay_g * pen)) if ay_g < 0.0 else obj["vy"]
                    if abs(vy_imp) < 0.25 or (lesson == "friction" and abs(vy_imp) < 0.5):
                        obj["vy"] = 0.0
                        if lesson == "kinematics":
                            obj["vx"] = 0.0
                        if ay_g <= 0.0:
                            obj["restingOnGround"] = True
                    else:
                        obj["vy"] = -vy_imp * rest
                        if lesson == "kinematics":
                            obj["vx"] *= 0.4
                        obj["restingOnGround"] = False
        else:
            obj["restingOnGround"] = False

        # Early exit checks
        if lesson == "kinematics" and obj["firstImpactX"] is not None:
            break
        if lesson in ("freefall", "workEnergy") and obj["firstImpactTime"] is not None:
            if obj["vy"] < 0.0 and sim_time - obj["firstImpactTime"] > 0.08:
                break
            if obj["restingOnGround"]:
                break
        if lesson == "friction" and sim_time > 0.25 and obj["restingOnGround"] and abs(obj["vx"]) < 0.02:
            break
        if lesson == "forces" and sim_time >= 0.4:
            if (obj["y"] - radius <= 0.02) and (abs(obj["vy"]) < 0.15):
                if coast_start is None:
                    coast_start = sim_time
                if sim_time - coast_start >= 2.5:
                    break
            else:
                coast_start = None

    if lesson in ("freefall", "workEnergy"):
        if obj["firstImpactTime"] is not None and obj["postImpactMaxY"] > 0.02:
            return obj["postImpactPeakX"] - init_x, obj["postImpactMaxY"]
        return obj["x"] - init_x, max(0.0, obj["y"] - radius)

    if lesson == "kinematics":
        impact_x = obj["firstImpactX"] if obj["firstImpactX"] is not None else obj["x"]
        return impact_x - init_x, 0.0

    if lesson == "friction":
        return obj["x"] - init_x, 0.0

    # forces
    return obj["x"] - init_x, max(0.0, obj["y"] - radius)


def extract_features(lesson: str, params: Dict[str, Any]) -> List[float]:
    """
    Builds a physics-informed SI feature vector (including drag ballistic ratio k/m
    and vacuum kinematic terms) so the ML surrogate focuses its capacity on the
    nonlinear aerodynamic drag, wind, and collision dynamics.
    """
    air_drag = bool(params.get("airDrag", False))
    rho = max(0.0, float(params.get("airDensity", 1.225))) if air_drag else 0.0
    wind_x = float(params.get("windX", 0.0)) if air_drag else 0.0
    mass = max(0.001, float(params.get("mass", 1.0)))
    r_phys = max(0.005, float(params.get("physRadius", 0.1)))
    cd = max(0.0, float(params.get("dragCoeff", 0.47)))
    area = math.pi * r_phys * r_phys
    k_over_m = (0.5 * rho * cd * area) / mass
    log_mass = math.log10(mass)
    log_km = math.log10(max(k_over_m, 1e-6))

    if lesson == "freefall":
        h0 = float(params.get("initHeight", 10.0))
        vy0 = float(params.get("initVel", 0.0))
        g = max(0.1, float(params.get("gravity", 9.8)))
        e = clamp(float(params.get("restitution", 0.8)), 0.0, 1.0)
        h_eff = h0 + (vy0 * vy0) / (2.0 * g)
        ideal_bounce = e * e * h_eff
        vt = math.sqrt(g / k_over_m) if k_over_m > 1e-9 else 500.0
        return [h0, vy0, g, e, ideal_bounce, min(vt, 500.0), log_mass, k_over_m, log_km, rho, wind_x]

    if lesson == "kinematics":
        y0 = max(0.0, float(params.get("initY", 0.0)))
        vx0 = float(params.get("initVelX", 10.0))
        vy0 = float(params.get("initVelY", 10.0))
        ax = float(params.get("accelX", 0.0))
        ay = float(params.get("accelY", -9.8))
        g_eff = max(0.1, -ay) if ay < -0.05 else 9.8
        disc = max(0.0, vy0 * vy0 + 2.0 * g_eff * y0)
        t_vac = max(0.0, (vy0 + math.sqrt(disc)) / g_eff)
        x_vac = vx0 * t_vac + 0.5 * ax * t_vac * t_vac
        speed0 = math.hypot(vx0 - wind_x, vy0)
        return [y0, vx0, vy0, ax, ay, t_vac, x_vac, speed0, log_mass, k_over_m, log_km, rho, wind_x]

    if lesson == "forces":
        y0 = max(0.0, float(params.get("initY", 0.0)))
        force = float(params.get("force", 15.0))
        angle = float(params.get("angle", 35.0))
        rad = math.radians(angle)
        vx0 = float(params.get("initVelX", 0.0))
        vy0 = float(params.get("initVelY", 0.0))
        use_g = 1.0 if bool(params.get("useGravity", True)) else 0.0
        g = max(0.1, float(params.get("gravity", 9.8)))
        ax0 = (force * math.cos(rad)) / mass
        ay0 = (force * math.sin(rad)) / mass - (g if use_g > 0.5 else 0.0)

        # Piecewise vacuum regime estimation matching simulate_outcome stopping rules
        liftoff = 1.0 if ay0 > 0.0 else 0.0
        if ay0 > 0.0:
            t_est = 15.0
            y_vac = y0 + vy0 * t_est + 0.5 * ay0 * t_est * t_est
        elif ay0 < -1e-4:
            disc = max(0.0, vy0 * vy0 + 2.0 * (-ay0) * y0)
            t_air = max(0.0, (vy0 + math.sqrt(disc)) / (-ay0)) if (y0 > 0.0 or vy0 > 0.0) else 0.0
            t_est = min(15.0, max(2.9, t_air + 2.5))
            y_vac = max(0.0, y0 + vy0 * t_est + 0.5 * ay0 * t_est * t_est) if t_air + 2.5 > 15.0 else 0.0
        else:
            t_est = 15.0 if (y0 > 0.02 or vy0 > 0.15) else 2.9
            y_vac = max(0.0, y0 + vy0 * t_est)
        x_vac = vx0 * t_est + 0.5 * ax0 * t_est * t_est
        return [
            y0, force, angle, mass, log_mass, vx0, vy0, use_g, g,
            ax0, ay0, liftoff, t_est, x_vac, y_vac,
            k_over_m, log_km, rho, wind_x,
        ]

    if lesson == "friction":
        y0 = max(0.0, float(params.get("initY", 0.0)))
        vx0 = float(params.get("initVelX", 10.0))
        mu = max(0.01, float(params.get("friction", 0.4)))
        g = max(0.1, float(params.get("gravity", 9.8)))
        dec = mu * g
        t_fall = math.sqrt(2.0 * y0 / g)
        t_slide = abs(vx0) / dec
        t_cap = min(25.0, t_fall + t_slide)
        t_ground = max(0.0, min(t_slide, t_cap - t_fall))
        sgn = 1.0 if vx0 >= 0.0 else -1.0
        x_cap = vx0 * t_cap - sgn * 0.5 * dec * t_ground * t_ground
        return [
            y0, vx0, mu, g, dec, t_fall, t_slide, t_cap, x_cap,
            log_mass, k_over_m, log_km, rho, wind_x,
        ]

    # workEnergy
    h0 = float(params.get("initHeight", 10.0))
    vx0 = float(params.get("initVelX", 0.0))
    g = max(0.1, float(params.get("gravity", 9.8)))
    e = clamp(float(params.get("restitution", 0.85)), 0.0, 1.0)
    ideal_bounce = e * e * h0
    t_fall = math.sqrt(2.0 * h0 / g)
    vt = math.sqrt(g / k_over_m) if k_over_m > 1e-9 else 500.0
    return [h0, vx0, g, e, ideal_bounce, t_fall, min(vt, 500.0), log_mass, k_over_m, log_km, rho, wind_x]


def check_in_distribution(lesson: str, params: Dict[str, Any]) -> Tuple[bool, List[str]]:
    """Checks SI inputs against the training range and reports exact OOD reasons."""
    fields_by_lesson = {
        "freefall": ["initHeight", "initVel", "gravity", "restitution", "mass"],
        "kinematics": ["initY", "initVelX", "initVelY", "accelX", "accelY", "mass"],
        "forces": ["initY", "force", "angle", "mass", "initVelX", "initVelY", "gravity"],
        "friction": ["initY", "initVelX", "friction", "gravity", "mass"],
        "workEnergy": ["initHeight", "initVelX", "gravity", "restitution", "mass"],
    }
    reasons: List[str] = []
    check_fields = list(fields_by_lesson.get(lesson, []))
    if bool(params.get("airDrag", False)):
        check_fields.extend(["airDensity", "windX"])

    for key in check_fields:
        if key not in params or key not in IN_DIST_BOUNDS:
            continue
        val = float(params[key])
        lo, hi, unit = IN_DIST_BOUNDS[key]
        if val < lo - 1e-6 or val > hi + 1e-6:
            reasons.append(f"{key}={val:.2f} {unit} outside [{lo}, {hi}]")

    if lesson == "forces" and not bool(params.get("useGravity", True)):
        reasons.append("zero-gravity force run (trained mostly with gravity)")

    return len(reasons) == 0, reasons
