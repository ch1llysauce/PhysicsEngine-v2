export const PIXELS_PER_METER = 20;
export const FIXED_DT = 1 / 120;
export const DEFAULT_RADIUS_M = 0.75;

/**
 * Computes instantaneous acceleration (ax, ay) in m/s^2 for an object in SI units.
 * Coordinate convention: +x is right, +y is up (y = 0 is ground).
 */
export function computeAcceleration(obj, lesson, defaults = {}) {
  const gravity = obj.gravity ?? defaults.gravity ?? 9.8;
  const friction = obj.friction ?? defaults.friction ?? 0.5;
  const mass = Math.max(obj.mass ?? 1, 0.001);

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
      ax = obj.accelX ?? 0;
      ay = obj.accelY ?? 0;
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
      const onGround = obj.y - obj.radius <= 0.005 && Math.abs(obj.vy) < 0.05;
      if (!onGround) {
        ay = -gravity;
      } else if (Math.abs(obj.vx) > 1e-4) {
        const frictionAccel = friction * gravity;
        ax = -Math.sign(obj.vx) * frictionAccel;
      }
      break;
    }

    default:
      break;
  }

  return { ax, ay };
}

/**
 * Creates a standardized physics object in SI units (meters, m/s, kg).
 */
export function createPhysicsObject(lesson, params = {}) {
  const radius = params.radius ?? DEFAULT_RADIUS_M;
  const x = Math.max(0, Number(params.initX ?? 0));
  const rawY = Number(params.initHeight ?? params.initY ?? 2.5);
  const y = Math.max(radius, rawY + radius);

  const base = {
    id: params.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    x,
    y,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    radius,
    mass: Math.max(0.1, Number(params.mass ?? 1)),
    gravity: Number(params.gravity ?? 9.8),
    restitution: clamp(Number(params.restitution ?? 0.8), 0, 1),
    friction: Math.max(0, Number(params.friction ?? 0.5)),
    force: Number(params.force ?? 10),
    angleDeg: Number(params.angle ?? 0),
    useGravity: params.useGravity !== undefined ? Boolean(params.useGravity) : true,
    accelX: Number(params.accelX ?? 0),
    accelY: Number(params.accelY ?? 0),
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
    if (lesson === "freefall") {
      obj.vx = 0;
    }

    const { ax: ax0, ay: ay0 } = computeAcceleration(obj, lesson, defaults);

    if (lesson === "friction") {
      const onGround = obj.y - obj.radius <= 0.005 && Math.abs(obj.vy) < 0.05;
      if (onGround && Math.abs(obj.vx) > 0) {
        const frictionAccel = (obj.friction ?? defaults.friction ?? 0.5) * (obj.gravity ?? defaults.gravity ?? 9.8);
        if (Math.abs(obj.vx) <= frictionAccel * dt) {
          obj.energyLost += 0.5 * obj.mass * obj.vx * obj.vx;
          obj.vx = 0;
          obj.ax = 0;
        }
      }
    }

    const prevVx = obj.vx;

    // Position update (Velocity Verlet)
    obj.x += obj.vx * dt + 0.5 * ax0 * dt * dt;
    obj.y += obj.vy * dt + 0.5 * ay0 * dt * dt;

    // Predicted velocity at t + dt
    const nextAcc = computeAcceleration(obj, lesson, defaults);
    obj.vx += 0.5 * (ax0 + nextAcc.ax) * dt;
    obj.vy += 0.5 * (ay0 + nextAcc.ay) * dt;
    obj.ax = nextAcc.ax;
    obj.ay = nextAcc.ay;

    // Track kinetic energy lost to friction
    if (lesson === "friction" && ax0 !== 0 && Math.sign(prevVx) === Math.sign(obj.vx)) {
      const dKE = 0.5 * obj.mass * (prevVx * prevVx - obj.vx * obj.vx);
      if (dKE > 0) obj.energyLost += dKE;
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
      if (ay <= 0) obj.restingOnGround = true;
    } else {
      obj.vy = -vyAtImpact * restitution;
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
    return { x: 0, y: 0, height: 0, vx: 0, vy: 0, speed: 0, ax: 0, ay: 0, accelMag: 0, pe: 0, ke: 0, totalE: 0, energyLost: 0 };
  }

  const height = Math.max(0, obj.y - obj.radius);
  const speed = Math.hypot(obj.vx, obj.vy);
  const accelMag = Math.hypot(obj.ax, obj.ay);
  const pe = obj.mass * obj.gravity * height;
  const ke = 0.5 * obj.mass * speed * speed;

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
    energyLost: obj.energyLost ?? 0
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
