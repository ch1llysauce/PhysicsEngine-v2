export const PIXELS_PER_METER = 20;
export const FIXED_DT = 1 / 120;
export const DEFAULT_RADIUS_M = 0.75;

export const ENVIRONMENT_PRESETS = {
  earth: { id: "earth", label: "Earth", gravity: 9.8, airDensity: 1.225 },
  moon: { id: "moon", label: "Moon", gravity: 1.62, airDensity: 0.0 },
  mars: { id: "mars", label: "Mars", gravity: 3.72, airDensity: 0.02 },
  jupiter: { id: "jupiter", label: "Jupiter", gravity: 24.8, airDensity: 0.16 }
};

export const OBJECT_PRESETS = {
  custom: { id: "custom", label: "Custom", mass: null, physRadius: 0.1, dragCoeff: 0.47, restitution: null },
  bowling: { id: "bowling", label: "Bowling Ball", mass: 7.0, physRadius: 0.109, dragCoeff: 0.47, restitution: 0.35 },
  basketball: { id: "basketball", label: "Basketball", mass: 0.62, physRadius: 0.12, dragCoeff: 0.50, restitution: 0.80 },
  tennis: { id: "tennis", label: "Tennis Ball", mass: 0.058, physRadius: 0.033, dragCoeff: 0.55, restitution: 0.75 },
  pingpong: { id: "pingpong", label: "Ping-Pong", mass: 0.0027, physRadius: 0.02, dragCoeff: 0.47, restitution: 0.88 }
};

/**
 * Computes quadratic aerodynamic drag force Fd = -0.5 * rho * Cd * A * |v_rel| * v_rel in Newtons.
 */
export function computeAirDragForce(obj, defaults = {}, velOverride = null) {
  const airDrag = obj.airDrag ?? defaults.airDrag ?? false;
  const rho = Math.max(0, Number(obj.airDensity ?? defaults.airDensity ?? 1.225));
  const rPhys = Math.max(0.005, Number(obj.physRadius ?? defaults.physRadius ?? 0.1));
  const area = Math.PI * rPhys * rPhys;

  if (!airDrag || rho <= 0) {
    return { fx: 0, fy: 0, mag: 0, area, relSpeed: 0 };
  }

  const cd = Math.max(0, Number(obj.dragCoeff ?? defaults.dragCoeff ?? 0.47));
  const windX = Number(obj.windX ?? defaults.windX ?? 0);
  const vx = velOverride ? velOverride.vx : obj.vx;
  const vy = velOverride ? velOverride.vy : obj.vy;
  const relVx = vx - windX;
  const relVy = vy;
  const relSpeed = Math.hypot(relVx, relVy);
  const k = 0.5 * rho * cd * area;
  const fx = -k * relSpeed * relVx;
  const fy = -k * relSpeed * relVy;
  return { fx, fy, mag: Math.hypot(fx, fy), area, relSpeed };
}

/**
 * Computes analytical terminal velocity vt = sqrt(2*m*g / (rho * Cd * A)) in m/s.
 */
export function computeTerminalVelocity(obj, defaults = {}) {
  const rho = Math.max(0, Number(obj.airDensity ?? defaults.airDensity ?? 1.225));
  const cd = Math.max(0, Number(obj.dragCoeff ?? defaults.dragCoeff ?? 0.47));
  const rPhys = Math.max(0.005, Number(obj.physRadius ?? defaults.physRadius ?? 0.1));
  const mass = Math.max(0.001, Number(obj.mass ?? defaults.mass ?? 1));
  const g = Math.max(0, Number(obj.gravity ?? defaults.gravity ?? 9.8));
  const denom = rho * cd * Math.PI * rPhys * rPhys;
  if (denom <= 1e-12 || g <= 0) return Infinity;
  return Math.sqrt((2 * mass * g) / denom);
}

/**
 * Computes instantaneous acceleration (ax, ay) in m/s^2 for an object in SI units.
 * Coordinate convention: +x is right, +y is up (y = 0 is ground).
 */
export function computeAcceleration(obj, lesson, defaults = {}, velOverride = null) {
  const gravity = obj.gravity ?? defaults.gravity ?? 9.8;
  const friction = obj.friction ?? defaults.friction ?? 0.5;
  const mass = Math.max(obj.mass ?? 1, 0.001);
  const curVx = velOverride ? velOverride.vx : obj.vx;
  const curVy = velOverride ? velOverride.vy : obj.vy;

  let ax = 0;
  let ay = 0;

  switch (lesson) {
    case "freefall":
    case "workEnergy": {
      if (!obj.restingOnGround) {
        ay = -gravity;
      }
      break;
    }

    case "kinematics": {
      if (obj.restingOnGround) {
        ax = 0;
        ay = Math.max(0, obj.accelY ?? 0);
      } else {
        ax = obj.accelX ?? 0;
        ay = obj.accelY ?? 0;
      }
      break;
    }

    case "forces": {
      const force = obj.force ?? 0;
      const angleRad = ((obj.angleDeg ?? 0) * Math.PI) / 180;
      ax = (force * Math.cos(angleRad)) / mass;
      ay = (force * Math.sin(angleRad)) / mass;
      if (obj.useGravity !== false) {
        ay -= gravity;
      }
      if (obj.restingOnGround && ay < 0) {
        ay = 0;
      }
      break;
    }

    case "friction": {
      const onGround = obj.y - obj.radius <= 0.005 && Math.abs(curVy) < 0.05;
      if (!onGround) {
        ay = -gravity;
      } else if (Math.abs(curVx) > 1e-4) {
        const frictionAccel = friction * gravity;
        ax = -Math.sign(curVx) * frictionAccel;
      }
      break;
    }

    default:
      break;
  }

  // Add quadratic air drag while airborne (prevents wind from sliding grounded balls)
  const airDrag = obj.airDrag ?? defaults.airDrag ?? false;
  if (airDrag && !obj.restingOnGround) {
    const drag = computeAirDragForce(obj, defaults, velOverride);
    const windX = Number(obj.windX ?? defaults.windX ?? 0);
    const allowHorizontalDrag = lesson !== "freefall" || Math.abs(windX) > 1e-4;
    if (allowHorizontalDrag) {
      ax += drag.fx / mass;
    }
    ay += drag.fy / mass;
  }

  return { ax, ay };
}

/**
 * Creates a standardized physics object in SI units (meters, m/s, kg).
 */
export function createPhysicsObject(lesson, params = {}) {
  const radius = params.radius ?? DEFAULT_RADIUS_M;
  const x = Number(params.initX ?? 0);
  const rawY = Number(params.initHeight ?? params.initY ?? 2.5);
  const y = Math.max(radius, rawY + radius);
  const inferredGravity =
    lesson === "kinematics" && params.gravity === undefined && Number.isFinite(Number(params.accelY))
      ? Math.max(0.1, Math.abs(Number(params.accelY)))
      : Number(params.gravity ?? 9.8);

  const base = {
    id: params.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    x,
    y,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    radius,
    physRadius: Math.max(0.005, Number(params.physRadius ?? 0.1)),
    mass: Math.max(0.001, Number(params.mass ?? 1)),
    gravity: inferredGravity,
    restitution: clamp(Number(params.restitution ?? 0.8), 0, 1),
    friction: Math.max(0, Number(params.friction ?? 0.5)),
    force: Number(params.force ?? 10),
    angleDeg: Number(params.angle ?? 0),
    useGravity: params.useGravity !== undefined ? Boolean(params.useGravity) : true,
    accelX: Number(params.accelX ?? 0),
    accelY: Number(params.accelY ?? 0),
    airDrag: Boolean(params.airDrag),
    airDensity: Math.max(0, Number(params.airDensity ?? 1.225)),
    dragCoeff: Math.max(0, Number(params.dragCoeff ?? 0.47)),
    windX: Number(params.windX ?? 0),
    objectPreset: params.objectPreset ?? "custom",
    restingOnGround: false,
    energyLost: 0,
    maxHeightY: y - radius,
    postImpactMaxY: 0,
    firstImpactX: null,
    firstImpactTime: null,
    trail: [{ t: 0, x, y, vx: 0, vy: 0 }]
  };

  if (lesson === "freefall") {
    base.vx = 0;
    base.vy = Number(params.initVel ?? 0);
  } else {
    base.vx = Number(params.initVelX ?? 0);
    base.vy = Number(params.initVelY ?? 0);
  }

  base.trail[0].vx = base.vx;
  base.trail[0].vy = base.vy;

  const initialAcc = computeAcceleration(base, lesson);
  base.ax = initialAcc.ax;
  base.ay = initialAcc.ay;
  return base;
}

/**
 * Advances all objects by `dt` seconds using Velocity Verlet integration
 * and resolves ground & circle-circle collisions.
 */
export function stepPhysics(objects, lesson, dt, simTime = 0, defaults = {}) {
  for (const obj of objects) {
    const airDrag = obj.airDrag ?? defaults.airDrag ?? false;
    const windX = Number(obj.windX ?? defaults.windX ?? 0);
    if (lesson === "freefall" && (!airDrag || Math.abs(windX) < 1e-4)) {
      obj.vx = 0;
    }

    const { ax: ax0, ay: ay0 } = computeAcceleration(obj, lesson, defaults);

    if (lesson === "friction") {
      const onGround = obj.y - obj.radius <= 0.005 && Math.abs(obj.vy) < 0.05;
      if (onGround && Math.abs(obj.vx) > 0) {
        const frictionAccel = (obj.friction ?? defaults.friction ?? 0.5) * (obj.gravity ?? defaults.gravity ?? 9.8);
        if (Math.abs(obj.vx) <= frictionAccel * dt && (!airDrag || Math.abs(windX) < 1e-4)) {
          obj.energyLost += 0.5 * obj.mass * obj.vx * obj.vx;
          obj.vx = 0;
          obj.ax = 0;
        }
      }
    }

    const prevVx = obj.vx;
    const prevVy = obj.vy;

    // Position update (Velocity Verlet / Heun predictor-corrector for velocity-dependent drag)
    obj.x += obj.vx * dt + 0.5 * ax0 * dt * dt;
    obj.y += obj.vy * dt + 0.5 * ay0 * dt * dt;

    // Predicted velocity at t + dt for accurate quadratic drag evaluation
    const predVel = airDrag
      ? { vx: obj.vx + ax0 * dt, vy: obj.vy + ay0 * dt }
      : null;
    const nextAcc = computeAcceleration(obj, lesson, defaults, predVel);
    obj.vx += 0.5 * (ax0 + nextAcc.ax) * dt;
    obj.vy += 0.5 * (ay0 + nextAcc.ay) * dt;
    obj.ax = nextAcc.ax;
    obj.ay = nextAcc.ay;

    // Track kinetic energy lost to friction
    if (lesson === "friction" && ax0 !== 0 && !airDrag && Math.sign(prevVx) === Math.sign(obj.vx)) {
      const dKE = 0.5 * obj.mass * (prevVx * prevVx - obj.vx * obj.vx);
      if (dKE > 0) obj.energyLost += dKE;
    }

    // Track energy dissipated by aerodynamic drag
    if (airDrag && !obj.restingOnGround) {
      const midVel = { vx: 0.5 * (prevVx + obj.vx), vy: 0.5 * (prevVy + obj.vy) };
      const dragMid = computeAirDragForce(obj, defaults, midVel);
      const dragWork = -(dragMid.fx * midVel.vx + dragMid.fy * midVel.vy) * dt;
      if (dragWork > 0) obj.energyLost += dragWork;
    }

    // Track peak height (bottom clearance above ground)
    const clearance = Math.max(0, obj.y - obj.radius);
    if (clearance > (obj.maxHeightY ?? 0)) {
      obj.maxHeightY = clearance;
    }
    if (obj.firstImpactTime !== null && clearance > (obj.postImpactMaxY ?? 0)) {
      obj.postImpactMaxY = clearance;
    }

    // Ground collision (except pure kinematics without ground)
    if (lesson !== "kinematics") {
      resolveGroundCollision(obj, lesson, simTime, defaults);
    } else if (obj.y - obj.radius < 0 && obj.vy < 0) {
      // Allow kinematics to still sit cleanly on ground if it descends there
      resolveGroundCollision(obj, lesson, simTime, defaults);
    }
  }

  // Pairwise elastic/inelastic circle collisions
  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      resolveCircleCollision(objects[i], objects[j], defaults.restitution);
    }
  }

  // Sample strobe trail every ~0.12 s
  for (const obj of objects) {
    const lastPoint = obj.trail?.[obj.trail.length - 1];
    if (!lastPoint || simTime - lastPoint.t >= 0.12) {
      if (!obj.trail) obj.trail = [];
      obj.trail.push({ t: simTime, x: obj.x, y: obj.y, vx: obj.vx, vy: obj.vy });
      if (obj.trail.length > 160) obj.trail.shift();
    }
  }
}

function resolveGroundCollision(obj, lesson, simTime, defaults = {}) {
  if (obj.y - obj.radius > 0) {
    obj.restingOnGround = false;
    return;
  }

  const penetration = obj.radius - obj.y;
  obj.y = obj.radius;

  if (obj.vy < 0) {
    if (obj.firstImpactX === null) {
      obj.firstImpactX = obj.x;
      obj.firstImpactTime = simTime;
    }

    const restitution =
      lesson === "friction" ? 0.2 : lesson === "kinematics" ? 0.25 : (obj.restitution ?? defaults.restitution ?? 0.8);
    const { ay } = computeAcceleration(obj, lesson, defaults);
    // Rewind velocity back to exact ground contact to avoid artificial energy gain
    const vyAtImpact = ay < 0 ? -Math.sqrt(Math.max(0, obj.vy * obj.vy + 2 * ay * penetration)) : obj.vy;
    const keBefore = 0.5 * obj.mass * vyAtImpact * vyAtImpact;

    if (Math.abs(vyAtImpact) < 0.25 || (lesson === "friction" && Math.abs(vyAtImpact) < 0.5)) {
      obj.energyLost += keBefore;
      obj.vy = 0;
      if (lesson === "kinematics") {
        obj.energyLost += 0.5 * obj.mass * obj.vx * obj.vx;
        obj.vx = 0;
      }
      if (ay <= 0) obj.restingOnGround = true;
    } else {
      obj.vy = -vyAtImpact * restitution;
      if (lesson === "kinematics") {
        obj.vx *= 0.4;
      }
      obj.y = obj.radius;
      const keAfter = 0.5 * obj.mass * obj.vy * obj.vy;
      obj.energyLost += Math.max(0, keBefore - keAfter);
      obj.restingOnGround = false;
    }
  }
}

function resolveCircleCollision(a, b, defaultRestitution = 0.8) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.radius + b.radius;

  if (dist >= minDist) return;

  const nx = dist > 1e-6 ? dx / dist : 1;
  const ny = dist > 1e-6 ? dy / dist : 0;
  const overlap = minDist - dist;

  const invMassA = 1 / a.mass;
  const invMassB = 1 / b.mass;
  const invMassSum = invMassA + invMassB;

  // Positional correction weighted by inverse mass
  a.x -= nx * overlap * (invMassA / invMassSum);
  a.y -= ny * overlap * (invMassA / invMassSum);
  b.x += nx * overlap * (invMassB / invMassSum);
  b.y += ny * overlap * (invMassB / invMassSum);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;

  if (velAlongNormal > 0) return;

  const e = Math.min(a.restitution ?? defaultRestitution, b.restitution ?? defaultRestitution);
  const j = (-(1 + e) * velAlongNormal) / invMassSum;

  const impulseX = j * nx;
  const impulseY = j * ny;

  a.vx -= impulseX * invMassA;
  a.vy -= impulseY * invMassA;
  b.vx += impulseX * invMassB;
  b.vy += impulseY * invMassB;
}

/**
 * Computes real-time telemetry (speed, energies, net acceleration) in SI units.
 */
export function computeTelemetry(obj) {
  if (!obj) {
    return {
      x: 0, y: 0, height: 0, vx: 0, vy: 0, speed: 0,
      ax: 0, ay: 0, accelMag: 0, pe: 0, ke: 0, totalE: 0,
      energyLost: 0, dragForce: 0, terminalVel: Infinity
    };
  }

  const height = Math.max(0, obj.y - obj.radius);
  const speed = Math.hypot(obj.vx, obj.vy);
  const accelMag = Math.hypot(obj.ax, obj.ay);
  const pe = obj.mass * obj.gravity * height;
  const ke = 0.5 * obj.mass * speed * speed;
  const drag = computeAirDragForce(obj);
  const terminalVel = computeTerminalVelocity(obj);

  return {
    x: obj.x,
    y: obj.y,
    height,
    vx: obj.vx,
    vy: obj.vy,
    speed,
    ax: obj.ax,
    ay: obj.ay,
    accelMag,
    pe,
    ke,
    totalE: pe + ke,
    energyLost: obj.energyLost ?? 0,
    dragForce: drag.mag,
    terminalVel
  };
}

/**
 * Evaluates user prediction against actual simulation outcome.
 */
export function evaluatePrediction(prediction, obj, lesson) {
  if (!prediction || !obj) return null;

  let actualX = obj.x;
  let actualY = Math.max(0, obj.y - obj.radius);
  let metricLabel = "Final Position";

  if (lesson === "freefall") {
    if (obj.firstImpactTime !== null && prediction.y > 0.4 && (obj.postImpactMaxY ?? 0) > 0.05) {
      actualX = obj.x;
      actualY = obj.postImpactMaxY;
      metricLabel = "1st Bounce Peak Height";
    } else if ((obj.maxHeightY ?? 0) > 0.5 && prediction.y > 0.4) {
      actualX = obj.x;
      actualY = obj.maxHeightY;
      metricLabel = "Peak Height";
    } else {
      actualX = obj.firstImpactX ?? obj.x;
      actualY = 0;
      metricLabel = "Landing Point";
    }
  } else if (lesson === "workEnergy") {
    if (obj.firstImpactTime !== null && prediction.y > 0.6 && (obj.postImpactMaxY ?? 0) > 0.05) {
      actualX = obj.x;
      actualY = obj.postImpactMaxY;
      metricLabel = "Bounce Peak Height";
    } else if (obj.firstImpactX !== null && prediction.y <= 0.6) {
      actualX = obj.firstImpactX;
      actualY = 0;
      metricLabel = "First Impact Point";
    } else {
      metricLabel = "Final Position";
    }
  } else if (lesson === "kinematics") {
    if (obj.firstImpactX !== null && prediction.y <= 1.0) {
      actualX = obj.firstImpactX;
      actualY = 0;
      metricLabel = "First Impact Point";
    } else {
      metricLabel = "Endpoint Position";
    }
  } else if (lesson === "friction") {
    actualX = obj.x;
    actualY = 0;
    metricLabel = "Stopping Point";
  } else if (lesson === "forces") {
    metricLabel = "Final Position";
  }

  const dx = actualX - prediction.x;
  const dy = actualY - prediction.y;
  const errorMeters = Math.hypot(dx, dy);
  const scaleRef = 10; // 10m = 0% score falloff reference
  const accuracy = clamp((1 - errorMeters / scaleRef) * 100, 0, 100);

  return {
    metricLabel,
    predictedX: prediction.x,
    predictedY: prediction.y,
    actualX,
    actualY,
    errorMeters,
    accuracy
  };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}
