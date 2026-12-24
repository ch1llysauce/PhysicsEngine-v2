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

### Optional: Start the Phase 3 Python ML Backend
The simulator works 100% offline in pure JS. To enable **Compare ML** (Human vs. ML vs. Physics + Out-of-Distribution detection) and **Save Scenes**, run the local Flask backend in a second terminal:

```powershell
# First-time setup (creates .venv, installs pinned deps, trains ml_model.pkl)
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Backend/requirement.txt
.\.venv\Scripts\python.exe Backend/logic/controller.py

# Start the local REST API on http://127.0.0.1:5000
.\.venv\Scripts\python.exe Backend/app.py
```
Then click the **ML Offline** pill in the Predict bar (or refresh) to connect.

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
  api.js          Backend HTTP client with graceful offline fallback (Phase 3)

Backend/
  app.py          Flask REST API (/health, /predict, /scenes)
  requirement.txt Pinned Python dependencies
  logic/utils.py  SI physics mirror, feature extraction, and OOD bounds
  logic/controller.py Dataset generator, model trainer, and inference controller
  models/ml_model.pkl Trained scikit-learn HistGradientBoostingRegressor bundle
  data/saved_scene.json Saved experiment scenes store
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

### Phase 3: Backend API & ML Surrogate Lab (Complete)
- Trained and validated `Backend/models/ml_model.pkl` on SI-unit simulated physics trajectories (including quadratic air drag and wind).
- Exposed `/health`, `/predict`, and `/scenes` endpoints via `Backend/app.py` with pinned dependencies in `Backend/requirement.txt`.
- Integrated `Frontend/api.js` for Human vs. ML vs. Physics prediction comparison, In-Distribution vs. Out-of-Distribution badges, honest MAE/RMSE metrics, scene persistence, and offline fallback.
