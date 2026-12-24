# PhysicsEngine v2 (2D Physics Lab)

Interactive 2D classical mechanics simulator built in SI units (`m`, `s`, `m/s`, `m/s²`, `N`, `kg`, `J`) with real-time analytical equations, prediction scoring, challenge targets, and live telemetry graphs.

## How to Run Locally

Because `Frontend/index.html` loads ES modules (`<script type="module">`), serve the `Frontend/` folder over a local HTTP server instead of opening the HTML file directly.

### Option 1: Python (built-in)
```powershell
python -m http.server 5501 --directory Frontend
```
Open `http://localhost:5501` in your browser.

### Option 2: VS Code Live Server
1. Install the **Live Server** extension (`Ritwick Dey`).
2. Right-click `Frontend/index.html` and select **Open with Live Server** (configured to port `5501` in `.vscode/settings.json`).

### Option 3: Node.js
```powershell
npx serve Frontend -l 5501
```
Open `http://localhost:5501` in your browser.

## Lessons & Features

- **5 Mechanics Lessons**: Free Fall, Kinematics (2D Projectile Motion), Forces & Motion (`F = ma`), Friction, and Work & Energy.
- **Predict Mode**: Drop a prediction pin on the canvas before running to score your accuracy in meters.
- **Challenge Mode**: Randomized targets with parameter highlighting and pass/miss feedback (visual guides stay hidden until the run finishes).
- **Equations & Live Computation**: Interactive KaTeX formulas with live numerical substitution, highlighted computed results, and toggleable canvas guides.
- **Multi-Ball & Collisions**: Spawn up to 10 balls, randomize scenes, click any ball to inspect or edit it, and observe elastic/inelastic collisions.
- **Camera, Replay & Export**: Scroll-wheel cursor zoom, `+ / -`, pan, Auto Fit, frame scrubber with playback speed (`0.5x`, `1x`, `2x`), and JSON / CSV / WebM export.
- **Light & Dark Mode**: Warm-paper light theme and carbon-graphite dark theme aligned with `HIG.md`.

## Keyboard Shortcuts

- `Space`: Play / Pause / Resume
- `R`: Reset / Try Again
- `F`: Toggle Auto Fit camera
- `Ctrl + Z`: Undo last parameter, preset, or multi-ball edit
- `Scroll Wheel` (on canvas): Cursor-anchored zoom in / out

## Project Structure

```text
Frontend/
  index.html      App layout and controls
  style.css       Light/dark themes and responsive styles
  physics.js      Pure SI-unit physics engine (Velocity Verlet, collisions, telemetry)
  equations.js    Per-lesson LaTeX formulas, live substitution, and canvas guides
  draw.js         HiDPI canvas renderer, vectors, overlays, and live telemetry chart
  ui.js           Lesson configs, presets, challenge generator, DOM controls, and readouts
  export.js       JSON/CSV/WebM export and shareable experiment URL helpers
  main.js         Simulation loop, camera state, ghost sync, and replay coordination
  api.js          Backend HTTP client (Phase 3)

Backend/          Python API and ML surrogate pipeline (Phase 3)
HIG.md            Human Interface Guidelines for the simulator UI
```

## Roadmap

### Phase 1: Core 2D Interactive Physics Lab (Complete)
- Pure SI-unit simulation engine covering 5 mechanics topics.
- Predict Mode, Challenge Mode, Multi-ball collisions, Replay scrubber, and JSON/CSV/WebM export.
- Live LaTeX equations with highlighted computation readouts, live telemetry graphs, and Light/Dark themes.

### Phase 2: Textbook Ideal vs. Real World (Complete)
- Toggleable air resistance (quadratic drag `Fd = 0.5 * rho * Cd * A * v^2`) and wind controls.
- Environment presets (Earth, Moon, Mars, Jupiter) and object presets (Bowling Ball, Basketball, Tennis Ball, Ping-Pong Ball).
- Ideal vs. Reality ghost ball overlay comparing textbook vacuum motion against real drag trajectories.
- 1-click Demo experiments (Apollo 15 Moon/Earth drops, Tennis Serve vs. Headwind, Mars Low-Gravity Arc) and shareable experiment URLs (`?exp=...`).

### Phase 3: Backend API & ML Surrogate Lab (Planned)
- Train and validate `Backend/models/ml_model.pkl` on simulated physics trajectories (including air drag cases with no simple closed-form formula).
- Expose `/health`, `/predict`, and `/scenes` endpoints via `Backend/app.py` with pinned dependencies in `Backend/requirement.txt`.
- Connect `Frontend/api.js` for Human vs. ML vs. Physics prediction comparison, In-Distribution vs. Out-of-Distribution indicators, honest MAE/RMSE error metrics, and offline fallback.
