---
description: Anti-AI-Slop engineering and UI discipline for PhysicsEngine-v2. Enforces authentic, functional, non-generic code and design.
---

# Anti-AI-Slop Rules

Follow these standards on every change to `PhysicsEngine-v2`:

## 1. Visual & UI Discipline (No Generic "AI Slop")
- **No decorative filler**: Do not add fake stats, placeholder testimonials, SaaS hero banners, meaningless badges, or "AI-powered" buzzword copy unless backed by a working model.
- **Restrained palette & hierarchy**: Keep a focused scientific-lab surface hierarchy (canvas/simulation is the focal point; controls and telemetry stay compact and scannable). Avoid random purple-pink gradients, excessive drop shadows, and glowing neon borders everywhere.
- **Real typography for numbers**: Use monospace / `tabular-nums` on live physics readouts, timers, coordinates, and chart axes so digits never jitter during `requestAnimationFrame`.
- **Every control must work**: Never render buttons, dropdowns, toggles, or backend status indicators that are stubs or no-ops.
- **No em dashes in copy**: Avoid em dashes (`—`) in UI strings, labels, comments, and documentation. Use periods, commas, colons, semicolons, or parentheses instead.

## 2. Physics & ML Integrity
- **SI units everywhere in logic**: Store and step physics state in meters, seconds, m/s, m/s², kg, N, and Joules inside `Frontend/physics.js`. Convert to pixels only inside `Frontend/draw.js`.
- **No hardcoded fake ML**: When integrating `Backend/models/ml_model.pkl`, compute real predictions and real error metrics (e.g., RMSE, meter error) from trained model inference; never fake outputs with random noise or analytical formulas disguised as ML.
- **Verify equations numerically**: Validate changes to `Frontend/physics.js` against analytical expectations (free fall timing, projectile range, friction stopping distance, energy conservation when restitution = 1).

## 3. Code Hygiene
- **Keep responsibilities separated**:
  - `Frontend/physics.js`: Pure simulation math (zero DOM access).
  - `Frontend/draw.js`: Canvas and chart rendering only.
  - `Frontend/ui.js`: DOM inputs, telemetry readouts, and mode/challenge controls.
  - `Frontend/api.js`: Backend HTTP calls only.
  - `Frontend/main.js`: Single `requestAnimationFrame` loop and state coordination.
- **No duplicated draw/physics blocks**: Reuse shared helpers instead of copying `switch (lesson)` rendering loops across live, replay, and export paths.
- **Only report verified behavior**: Never claim tests passed or UI rendered cleanly without running them after the final edit.
