# Human Interface Guidelines: PhysicsEngine v2

Actionable design standards for this web-based 2D physics simulator, adapting classic Human Interface Guidelines (**Clarity**, **Deference**, **Depth**) to scientific simulation and interactive prediction workflows.

---

## 1. Core Principles

- **Deference to the Simulation**: The 2D physics canvas is the focal point. Keep headers, descriptions, and controls compact so the stage, playback bar, and live graph stay immediately usable without scrolling on desktop.
- **Clarity in Physical Units**: Every input, axis tick, canvas label, and telemetry readout must state explicit **SI units** (`m`, `s`, `m/s`, `m/s²`, `N`, `kg`, `J`). Never display raw pixel units to the user.
- **Direct Manipulation & Feedback**: When **Predict Mode** is active, show a `crosshair` cursor on the canvas, render the pinned `(x, y)` coordinates immediately, and connect prediction to actual outcome with a clear error distance line after simulation.

---

## 2. Layout & Spatial Hierarchy

- **Two-Zone Lab Workspace**:
  - **Primary Stage (Left, ~62% width)**: Lesson banner, Predict Mode bar, 2:1 simulation canvas, playback controls, replay scrubber, and export actions.
  - **Inspector Column (Right, ~38% width, min 320px)**: Parameters, Prediction & Score, Live Telemetry, and Live Physics Graph.
- **Responsive Breakpoint**: Collapse cleanly into a single vertical column below `980px` viewport width while keeping the canvas ahead of secondary cards.
- **Spacing Scale**: Use consistent increments (`4px`, `8px`, `12px`, `16px`, `24px`) across cards, form grids, and button rows.

---

## 3. Color & Semantic Discipline

Use restrained, tactile scientific-instrument palettes (warm paper in Light Mode, carbon graphite in Dark Mode) so vectors, trails, and overlays stay legible without generic neon/rainbow clutter:

- **Light Surfaces**: Background `#f5f4f0`, Cards & Canvas `#ffffff`, Subtle Controls `#faf9f6`, Borders `#e4e2dc`, Text `#18181b`.
- **Dark Surfaces**: Background `#121316`, Cards `#191b1f`, Canvas `#14161a`, Subtle Controls `#22252b`, Borders `#2e323b`, Text `#f4f4f5`.
- **Semantic Accents Only** *(no decorative neon gradients or purple/pink filler)*:
  - **Primary / Blueprint (`#0f62fe` / `#4589ff`)**: Active actions, primary lesson state, equation guides, velocity plots.
  - **Prediction / Force (`#b45309` / `#d97706`)**: Prediction pin, pause state, net acceleration vector (`a`).
  - **Target / Pass (`#15803d` / `#22c55e`)**: Challenge target zones, accurate predictions, height / potential energy plots.
  - **Danger / Error (`#b91c1c` / `#f87171`)**: Reset actions, missed target feedback, large prediction errors.
- **Contrast**: Maintain at least **4.5:1** contrast for body labels and **3:1** for UI borders, vectors, and chart gridlines.

---

## 4. Typography & Numerical Readouts

- **UI Copy**: System UI sans-serif (`system-ui, -apple-system, sans-serif`) for crisp readability and fast loading.
- **Dynamic Numbers**: Use monospace (`ui-monospace, SFMono-Regular, monospace`) with `font-variant-numeric: tabular-nums` on timers, telemetry cards, and canvas HUD tags so digits stay aligned and never jitter at 60 FPS.
- **Precision**: Format live readouts consistently (`0.00` for distances, speeds, and time; `0.0` for Joules in compact summaries).

---

## 5. Controls, States & Accessibility

- **Explicit State Transitions**: Disable incompatible actions rather than letting clicks fail silently:
  - `Spawn` / `Clear` / `Predict Pin` disabled while running or replaying.
  - `Replay` and Export controls disabled until at least one simulation frame exists.
  - Toggle primary action label clearly (`Start` → `Pause` → `Resume`).
- **Keyboard & Focus**: All buttons, lesson tabs, checkboxes, and range sliders must be native focusable controls with visible focus outlines (`:focus-visible`) and paired `<label>` elements.
- **Honest Status Feedback**: Never display placeholder badges, fake loading states, or mocked ML scores.

---

## 6. Canvas & Chart Hygiene

- **HiDPI Rendering**: Always scale `<canvas>` backing stores by `window.devicePixelRatio` so gridlines, text, and vectors render razor-sharp.
- **Minimal On-Canvas Text**: Show at most one concise readout line per object on the canvas; put full multi-metric breakdowns in the **Live Telemetry** panel.
- **Synchronized Scrubbing**: Dragging `#replaySlider` must update the canvas objects, timer pill, live telemetry card, and vertical cursor on `#telemetryChart` in lockstep.
