---
name: physics-sim-lesson
description: Step-by-step workflow to add or modify a physics lesson, challenge preset, or prediction metric across Frontend/physics.js, draw.js, ui.js, and main.js. Use when adding new mechanics topics or tuning existing simulation behavior.
---

# Physics Simulator Lesson Workflow

Follow these steps whenever adding or updating a simulation lesson.

## Steps

1. **Define SI Physics in `Frontend/physics.js`**
   - Keep `Frontend/physics.js` pure (no `document` or `window` references).
   - Add lesson acceleration logic in `computeAcceleration(obj, lesson, defaults)`.
   - Ensure `createPhysicsObject(lesson, params)` initializes all required SI fields (`x`, `y`, `vx`, `vy`, `radius`, `mass`, etc.).
   - Update `evaluatePrediction(prediction, obj, lesson)` so Predict Mode evaluates the meaningful physical outcome for that lesson (e.g., landing point, peak height, stopping distance).

2. **Add Visuals in `Frontend/draw.js`**
   - Add lesson palette entry in `LESSON_COLORS`.
   - Render only relevant vectors (velocity `v`, acceleration `a`) and concise SI readouts inside `drawPhysicsObject()`.

3. **Configure UI & Challenge in `Frontend/ui.js`**
   - Add the lesson entry in `LESSON_CONFIG` with `title`, `description`, `predictPrompt`, `challenge`, and typed `fields` with SI units.
   - Add the navigation button (`data-lesson="..."`) in `Frontend/index.html` if creating a new lesson.

4. **Verify Numerically & Structurally**
   - Run syntax checks on all Frontend modules:
     ```powershell
     node --check Frontend/physics.js; node --check Frontend/draw.js; node --check Frontend/ui.js; node --check Frontend/main.js
     ```
   - Run a Node script against `Frontend/physics.js` comparing simulated outcomes against analytical physics formulas (impact time, range, stopping distance, or energy conservation) and confirm zero `NaN` values.
