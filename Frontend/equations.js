/**
 * Per-lesson physics equations, LaTeX expressions, live numerical substitution,
 * and analytical visual guides for canvas rendering.
 */

import { computeAirDragForce, computeTerminalVelocity } from "./physics.js";

export const AIR_DRAG_EQUATION = {
  id: "air-drag",
  name: "Air Drag & Terminal Velocity",
  symbolic: "Fd = ½ρCdAv²,  vt = √(2mg / ρCdA)",
  latex: String.raw`F_d = \frac{1}{2}\rho C_d A v_{\text{rel}}^2,\quad v_t = \sqrt{\frac{2mg}{\rho C_d A}}`,
  evaluate(params, obj) {
    const rho = Math.max(0, Number(obj?.airDensity ?? params.airDensity ?? 1.225));
    const cd = Math.max(0, Number(obj?.dragCoeff ?? params.dragCoeff ?? 0.47));
    const rPhys = Math.max(0.005, Number(obj?.physRadius ?? params.physRadius ?? 0.1));
    const area = Math.PI * rPhys * rPhys;
    const mass = Math.max(0.001, Number(obj?.mass ?? params.mass ?? 1));
    const g = Math.max(0.1, Number(obj?.gravity ?? params.gravity ?? Math.abs(Number(params.accelY ?? 9.8)) ?? 9.8));
    const windX = Number(obj?.windX ?? params.windX ?? 0);

    const probe = obj ?? {
      vx: Number(params.initVelX ?? 0),
      vy: Number(params.initVelY ?? params.initVel ?? 0),
      airDrag: true,
      airDensity: rho,
      dragCoeff: cd,
      physRadius: rPhys,
      mass,
      gravity: g,
      windX
    };
    const drag = computeAirDragForce({ ...probe, airDrag: true });
    const vt = computeTerminalVelocity({ ...probe, airDensity: rho, dragCoeff: cd, physRadius: rPhys, mass, gravity: g });
    const vtStr = Number.isFinite(vt) ? `${vt.toFixed(1)} m/s` : "∞ (Vacuum)";
    const fdStr = drag.mag < 0.01 && drag.mag > 0 ? drag.mag.toFixed(4) : drag.mag.toFixed(2);

    if (rho <= 0) {
      return {
        substituted: `ρ = 0.000 kg/m³ (Vacuum) -> Fd = 0.00 N`,
        substitutedLatex: String.raw`\rho = 0.000\text{ kg/m}^3\;\text{(Vacuum)},\quad F_d = 0.00\text{ N}`,
        result: "Vacuum (No Drag)",
        guide: null
      };
    }

    return {
      substituted: `Fd = ½(${rho.toFixed(3)})(${cd.toFixed(2)})(${area.toFixed(4)})(${drag.relSpeed.toFixed(2)})², m = ${mass < 0.1 ? mass.toFixed(4) : mass.toFixed(2)} kg`,
      substitutedLatex: String.raw`F_d = \frac{1}{2}(${rho.toFixed(3)})(${cd.toFixed(2)})(${area.toFixed(4)})(${drag.relSpeed.toFixed(2)})^2,\quad v_t = ${Number.isFinite(vt) ? vt.toFixed(1) : String.raw`\infty`}\text{ m/s}`,
      result: `Fd = ${fdStr} N · vt = ${vtStr}`,
      guide: null
    };
  }
};

export function getEquationsForLesson(lesson, airDrag = false) {
  const base = LESSON_EQUATIONS[lesson] ?? [];
  return airDrag ? [...base, AIR_DRAG_EQUATION] : base;
}

export const LESSON_EQUATIONS = {
  freefall: [
    {
      id: "ff-bounce",
      name: "1st Bounce Peak Height",
      symbolic: "h₁ = e² · h₀",
      latex: String.raw`h_1 = e^2 h_0`,
      evaluate(params) {
        const g = Math.max(0.1, Number(params.gravity ?? 9.8));
        const h0 = Number(params.initHeight ?? 10);
        const vy0 = Number(params.initVel ?? 0);
        const e = Number(params.restitution ?? 0.8);
        const x0 = Number(params.initX ?? 4);
        const hEff = h0 + (vy0 * vy0) / (2 * g);
        const h1 = e * e * hEff;
        const substituted =
          Math.abs(vy0) < 0.01
            ? `h₁ = (${e.toFixed(2)})² × ${h0.toFixed(2)}`
            : `h₁ = (${e.toFixed(2)})² × (${h0.toFixed(2)} + ${vy0.toFixed(1)}²/(2×${g.toFixed(1)}))`;
        const substitutedLatex =
          Math.abs(vy0) < 0.01
            ? String.raw`h_1 = (${e.toFixed(2)})^2 \times ${h0.toFixed(2)}`
            : String.raw`h_1 = (${e.toFixed(2)})^2 \left(${h0.toFixed(2)} + \frac{(${vy0.toFixed(1)})^2}{2(${g.toFixed(1)})}\right)`;
        return {
          substituted,
          substitutedLatex,
          result: `= ${h1.toFixed(2)} m`,
          guide: { type: "heightLine", y: h1, x: x0, label: `Formula h₁ = ${h1.toFixed(2)} m` }
        };
      }
    },
    {
      id: "ff-pos",
      name: "Height vs. Time",
      symbolic: "y(t) = h₀ + v₀t − ½gt²",
      latex: String.raw`y(t) = h_0 + v_0 t - \frac{1}{2}gt^2`,
      evaluate(params, obj, t = 0) {
        const g = Number(params.gravity ?? 9.8);
        const h0 = Number(params.initHeight ?? 10);
        const v0 = Number(params.initVel ?? 0);
        const yCalc = Math.max(0, h0 + v0 * t - 0.5 * g * t * t);
        const actualH = obj ? Math.max(0, obj.y - obj.radius) : yCalc;
        return {
          substituted: `y(${t.toFixed(2)}s) = ${h0.toFixed(1)} + ${v0.toFixed(1)}(${t.toFixed(2)}) − ½(${g.toFixed(1)})(${t.toFixed(2)})²`,
          substitutedLatex: String.raw`y(${t.toFixed(2)}) = ${h0.toFixed(1)} + (${v0.toFixed(1)})(${t.toFixed(2)}) - \frac{1}{2}(${g.toFixed(1)})(${t.toFixed(2)})^2`,
          result: `= ${actualH.toFixed(2)} m`,
          guide: { type: "heightLine", y: actualH, x: Number(params.initX ?? 4), label: `Current y = ${actualH.toFixed(2)} m` }
        };
      }
    },
    {
      id: "ff-vel",
      name: "Velocity vs. Time",
      symbolic: "v(t) = v₀ − g·t",
      latex: String.raw`v(t) = v_0 - g t`,
      evaluate(params, obj, t = 0) {
        const g = Number(params.gravity ?? 9.8);
        const v0 = Number(params.initVel ?? 0);
        const vyNow = obj ? obj.vy : v0 - g * t;
        return {
          substituted: `v(${t.toFixed(2)}s) = ${v0.toFixed(1)} − (${g.toFixed(1)})(${t.toFixed(2)})`,
          substitutedLatex: String.raw`v(${t.toFixed(2)}) = ${v0.toFixed(1)} - (${g.toFixed(1)})(${t.toFixed(2)})`,
          result: `= ${vyNow.toFixed(2)} m/s`,
          guide: null
        };
      }
    }
  ],

  kinematics: [
    {
      id: "kin-traj",
      name: "2D Trajectory Curve",
      symbolic: "x(t) = x₀ + v₀x·t + ½aₓt²,  y(t) = y₀ + v₀y·t + ½aᵧt²",
      latex: String.raw`x(t) = x_0 + v_{0x}t + \frac{1}{2}a_x t^2,\quad y(t) = y_0 + v_{0y}t + \frac{1}{2}a_y t^2`,
      evaluate(params, _obj, t = 0) {
        const x0 = Number(params.initX ?? 0);
        const y0 = Number(params.initY ?? 0);
        const vx0 = Number(params.initVelX ?? 10);
        const vy0 = Number(params.initVelY ?? 10);
        const ax = Number(params.accelX ?? 0);
        const ay = Number(params.accelY ?? -9.8);

        const points = sampleTrajectory(x0, y0, vx0, vy0, ax, ay, 8.0);
        const last = points[points.length - 1] ?? { x: x0, y: y0 };
        const xt = x0 + vx0 * t + 0.5 * ax * t * t;
        const yt = Math.max(0, y0 + vy0 * t + 0.5 * ay * t * t);

        return {
          substituted: `At t = ${t.toFixed(2)} s: (x, y) = (${xt.toFixed(2)}, ${yt.toFixed(2)}) m`,
          substitutedLatex: String.raw`t = ${t.toFixed(2)}\text{ s}:\;\; (x, y) = (${xt.toFixed(2)},\; ${yt.toFixed(2)})\text{ m}`,
          result: `End (${last.x.toFixed(2)}, ${last.y.toFixed(2)}) m`,
          guide: { type: "trajectory", points, label: `Formula end (${last.x.toFixed(1)}, ${last.y.toFixed(1)}m)` }
        };
      }
    },
    {
      id: "kin-speed",
      name: "Resultant Speed",
      symbolic: "|v| = √(vₓ² + vᵧ²)",
      latex: String.raw`|\vec{v}| = \sqrt{v_x^2 + v_y^2}`,
      evaluate(params, obj) {
        const vx = obj ? obj.vx : Number(params.initVelX ?? 0);
        const vy = obj ? obj.vy : Number(params.initVelY ?? 0);
        const speed = Math.hypot(vx, vy);
        return {
          substituted: `|v| = √((${vx.toFixed(2)})² + (${vy.toFixed(2)})²)`,
          substitutedLatex: String.raw`|\vec{v}| = \sqrt{(${vx.toFixed(2)})^2 + (${vy.toFixed(2)})^2}`,
          result: `= ${speed.toFixed(2)} m/s`,
          guide: null
        };
      }
    }
  ],

  forces: [
    {
      id: "for-newton",
      name: "Newton's 2nd Law",
      symbolic: "aₓ = (F cos θ)/m,  aᵧ = (F sin θ)/m − g",
      latex: String.raw`a_x = \frac{F\cos\theta}{m},\quad a_y = \frac{F\sin\theta}{m} - g`,
      evaluate(params) {
        const F = Number(params.force ?? 15);
        const m = Math.max(0.1, Number(params.mass ?? 1));
        const deg = Number(params.angle ?? 35);
        const rad = (deg * Math.PI) / 180;
        const g = params.useGravity !== false ? 9.8 : 0;
        const ax = (F * Math.cos(rad)) / m;
        const ay = (F * Math.sin(rad)) / m - g;

        const x0 = Number(params.initX ?? 0);
        const y0 = Number(params.initY ?? 0);
        const vx0 = Number(params.initVelX ?? 0);
        const vy0 = Number(params.initVelY ?? 0);
        const points = sampleTrajectory(x0, y0, vx0, vy0, ax, ay, 3.0);

        return {
          substituted: `aₓ = (${F.toFixed(1)} cos ${deg}°)/${m.toFixed(1)}, aᵧ = (${F.toFixed(1)} sin ${deg}°)/${m.toFixed(1)} − ${g.toFixed(1)}`,
          substitutedLatex: String.raw`a_x = \frac{${F.toFixed(1)}\cos(${deg}^\circ)}{${m.toFixed(1)}},\quad a_y = \frac{${F.toFixed(1)}\sin(${deg}^\circ)}{${m.toFixed(1)}} - ${g.toFixed(1)}`,
          result: `(${ax.toFixed(2)}, ${ay.toFixed(2)}) m/s²`,
          guide: { type: "trajectory", points, label: `F = ma path` }
        };
      }
    },
    {
      id: "for-fnet",
      name: "Net Force Magnitude",
      symbolic: "F_net = √(Fₓ² + Fᵧ²)",
      latex: String.raw`|\vec{F}_{\text{net}}| = \sqrt{F_x^2 + F_y^2}`,
      evaluate(params) {
        const F = Number(params.force ?? 15);
        const m = Math.max(0.1, Number(params.mass ?? 1));
        const deg = Number(params.angle ?? 35);
        const rad = (deg * Math.PI) / 180;
        const g = params.useGravity !== false ? 9.8 : 0;
        const fx = F * Math.cos(rad);
        const fy = F * Math.sin(rad) - m * g;
        const fNet = Math.hypot(fx, fy);
        return {
          substituted: `Fₓ = ${fx.toFixed(2)} N, Fᵧ = ${fy.toFixed(2)} N`,
          substitutedLatex: String.raw`F_x = ${fx.toFixed(2)}\text{ N},\quad F_y = ${fy.toFixed(2)}\text{ N}`,
          result: `= ${fNet.toFixed(2)} N`,
          guide: null
        };
      }
    }
  ],

  friction: [
    {
      id: "fri-stop",
      name: "Stopping Distance",
      symbolic: "x_stop = x₀ + v₀x² / (2·μ·g)",
      latex: String.raw`x_{\text{stop}} = x_0 + \frac{v_{0x}^2}{2\mu g}`,
      evaluate(params) {
        const x0 = Number(params.initX ?? 0);
        const vx0 = Number(params.initVelX ?? 10);
        const mu = Math.max(0.01, Number(params.friction ?? 0.4));
        const g = Math.max(0.1, Number(params.gravity ?? 9.8));
        const dist = (vx0 * vx0) / (2 * mu * g);
        const xStop = x0 + Math.sign(vx0 || 1) * dist;
        return {
          substituted: `x_stop = ${x0.toFixed(1)} + (${vx0.toFixed(1)})² / (2 × ${mu.toFixed(2)} × ${g.toFixed(1)})`,
          substitutedLatex: String.raw`x_{\text{stop}} = ${x0.toFixed(1)} + \frac{(${vx0.toFixed(1)})^2}{2(${mu.toFixed(2)})(${g.toFixed(1)})}`,
          result: `= ${xStop.toFixed(2)} m`,
          guide: { type: "stopLine", x: xStop, label: `Formula stop: ${xStop.toFixed(2)} m` }
        };
      }
    },
    {
      id: "fri-force",
      name: "Kinetic Friction Force",
      symbolic: "fₖ = μ · m · g",
      latex: String.raw`f_k = \mu m g`,
      evaluate(params) {
        const mu = Number(params.friction ?? 0.4);
        const m = Number(params.mass ?? 1);
        const g = Number(params.gravity ?? 9.8);
        const fk = mu * m * g;
        const decel = mu * g;
        return {
          substituted: `fₖ = ${mu.toFixed(2)} × ${m.toFixed(1)} × ${g.toFixed(1)} (a = −${decel.toFixed(2)} m/s²)`,
          substitutedLatex: String.raw`f_k = (${mu.toFixed(2)})(${m.toFixed(1)})(${g.toFixed(1)}) \quad (a = -${decel.toFixed(2)}\text{ m/s}^2)`,
          result: `= ${fk.toFixed(2)} N`,
          guide: null
        };
      }
    }
  ],

  workEnergy: [
    {
      id: "we-conservation",
      name: "Mechanical Energy",
      symbolic: "E = PE + KE = mgh + ½mv²",
      latex: String.raw`E = mgh + \frac{1}{2}mv^2`,
      evaluate(params, obj) {
        const m = Number(params.mass ?? 2);
        const g = Number(params.gravity ?? 9.8);
        const h = obj ? Math.max(0, obj.y - obj.radius) : Number(params.initHeight ?? 10);
        const v = obj ? Math.hypot(obj.vx, obj.vy) : Math.abs(Number(params.initVelX ?? 0));
        const pe = m * g * h;
        const ke = 0.5 * m * v * v;
        return {
          substituted: `PE = ${pe.toFixed(1)} J, KE = ${ke.toFixed(1)} J`,
          substitutedLatex: String.raw`PE = ${m.toFixed(1)}(${g.toFixed(1)})(${h.toFixed(2)}) = ${pe.toFixed(1)}\text{ J},\;\; KE = \frac{1}{2}(${m.toFixed(1)})(${v.toFixed(2)})^2 = ${ke.toFixed(1)}\text{ J}`,
          result: `E = ${(pe + ke).toFixed(1)} J`,
          guide: { type: "heightLine", y: Number(params.initHeight ?? 10), x: Number(params.initX ?? 5), label: `Initial h₀ = ${Number(params.initHeight ?? 10).toFixed(2)} m` }
        };
      }
    },
    {
      id: "we-bounce",
      name: "Bounce Energy & Peak",
      symbolic: "h₁ = e² · h₀,  E₁ = e² · E₀",
      latex: String.raw`h_1 = e^2 h_0,\quad E_1 = e^2 E_0`,
      evaluate(params) {
        const e = Number(params.restitution ?? 0.85);
        const h0 = Number(params.initHeight ?? 10);
        const m = Number(params.mass ?? 2);
        const g = Number(params.gravity ?? 9.8);
        const h1 = e * e * h0;
        const e0 = m * g * h0;
        const e1 = e * e * e0;
        return {
          substituted: `h₁ = (${e.toFixed(2)})² × ${h0.toFixed(2)}, E₁ = (${e.toFixed(2)})² × ${e0.toFixed(1)} J`,
          substitutedLatex: String.raw`h_1 = (${e.toFixed(2)})^2(${h0.toFixed(2)}),\quad E_1 = (${e.toFixed(2)})^2(${e0.toFixed(1)}\text{ J})`,
          result: `${h1.toFixed(2)} m · ${e1.toFixed(1)} J`,
          guide: { type: "heightLine", y: h1, x: Number(params.initX ?? 5), label: `Formula h₁ = ${h1.toFixed(2)} m` }
        };
      }
    }
  ]
};

function sampleTrajectory(x0, y0, vx0, vy0, ax, ay, maxTime) {
  const pts = [];
  const steps = 60;
  const dt = maxTime / steps;
  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const x = x0 + vx0 * t + 0.5 * ax * t * t;
    const y = y0 + vy0 * t + 0.5 * ay * t * t;
    if (i > 0 && y < 0) {
      const prev = pts[pts.length - 1];
      const frac = prev.y / (prev.y - y || 1);
      pts.push({ x: prev.x + (x - prev.x) * frac, y: 0 });
      break;
    }
    pts.push({ x, y: Math.max(0, y) });
    if (x > 250 || y > 120) break;
  }
  return pts;
}
