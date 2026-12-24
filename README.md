# PhysicsEngine v2 (2D Physics Lab)

Interactive 2D classical mechanics simulator built in SI units (`m`, `s`, `m/s`, `m/s²`, `N`, `kg`, `J`) with real-time analytical KaTeX equations, air drag & wind ghosts, ML surrogate comparison with out-of-distribution checks, and Supabase cloud scene syncing.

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

### Optional: Run the Local Python ML Backend
The simulator runs 100% client-side in pure JS even if the backend is offline. When running on `localhost`, `Frontend/api.js` connects to `http://127.0.0.1:5000` by default (unless overridden via `?api=...` or `localStorage.physicsApiUrl`):

```powershell
# First-time setup (creates .venv, installs pinned deps, trains ml_model.pkl)
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Backend/requirement.txt
.\.venv\Scripts\python.exe Backend/logic/controller.py

# Start the local REST API on http://127.0.0.1:5000
.\.venv\Scripts\python.exe Backend/app.py
```

## Cloud Architecture & Deployment

- **Frontend (Vercel)**: Set **Root Directory** to `Frontend` and **Framework Preset** to `Other`. `Frontend/vercel.json` proxies `/ml-api/*` same-origin to Render so ML requests avoid cross-origin adblocker blocks and CORS issues.
- **ML Surrogate API (Render)**: Configured via `render.yaml` (`gunicorn --chdir Backend app:app --bind 0.0.0.0:$PORT --workers 1 --threads 2 --timeout 60`, `/health` check).
- **Cloud Auth & Saved Scenes (Supabase)**:
  - Guest Mode stays open for the simulator, built-in demos, and ML predictions.
  - Signing in via **Google OAuth** or **Email & Password** (including show/hide password toggle and forgot/recovery password flow) syncs per-user scenes to `public.physics_scenes` in Supabase Postgres with strict Row-Level Security (`(select auth.uid()) = user_id`).
  - Run `Backend/supabase_schema.sql` once in the Supabase SQL Editor to create `public.physics_scenes` and its RLS policies.
  - `.github/workflows/keep-supabase-alive.yml` runs twice weekly (`cron: '0 12 * * 1,4'`) to keep the Supabase free-tier project active.

## Lessons & Features

- **5 Mechanics Lessons**: Free Fall, Kinematics (2D Projectile Motion), Forces & Motion (`F = ma`), Friction, and Work & Energy.
- **Predict Mode & Challenge Mode**: Drop prediction pins on the canvas, compete against randomized challenges with Challenge Duel (`Human vs. ML`), and keep guides hidden until completion.
- **Textbook Ideal vs. Real World**: Quadratic air drag, wind speed, planet presets (Earth, Moon, Mars, Jupiter), object presets (Bowling, Basketball, Tennis, Ping-Pong), and 3 Ghost comparison modes (`Vacuum`, `Earth`, `Previous Run`) rendered on both canvas and live telemetry chart.
- **Equations & Live Computation**: Interactive KaTeX formulas with live numerical substitution, computed results, and toggleable canvas guides.
- **Multi-Ball, Replay Keyframes & Export**: Up to 10 colliding balls, randomizer, cursor-anchored zoom + Auto Fit, clickable replay keyframe pills (`Start`, `Peak` / `Bounce Peak`, `Impact`, `Stop`) with color-coded slider track marks, draggable live telemetry chart scrubbing, URL share (`?exp=...`), and JSON / CSV / WebM export.
- **Light & Dark Mode**: Warm-paper light theme and carbon-graphite dark theme aligned with `HIG.md`, including an adaptive brand logo and favicon.

## Keyboard Shortcuts

- `Space`: Play / Pause / Resume
- `R`: Reset / Try Again
- `F`: Toggle Auto Fit camera
- `Ctrl + Z`: Undo last parameter, preset, or multi-ball edit
- `Scroll Wheel` (on canvas): Cursor-anchored zoom in / out

## Project Structure

```text
Frontend/
  index.html      App layout, dialogs (Help & Cloud Account), and controls
  style.css       Light/dark HIG themes, auth/keyframe styles, and responsive layout
  favicon.svg     Adaptive light/dark brand icon
  config.js       Public runtime config (ML proxy path + public Supabase URL/key)
  physics.js      Pure SI-unit physics engine (Velocity Verlet, collisions, telemetry)
  equations.js    Per-lesson LaTeX formulas, live substitution, and canvas guides
  draw.js         HiDPI canvas renderer, vectors, overlays, and scrubbable telemetry chart
  ui.js           Lesson configs, presets, challenge generator, keyframes, and DOM controls
  export.js       JSON/CSV/WebM export and shareable experiment URL helpers
  api.js          Backend HTTP client with same-origin cloud proxy & offline fallback
  supabase.js     Pinned @supabase/supabase-js Auth & per-user cloud scenes client
  main.js         Simulation loop, camera, ghost sync, auth flow, and replay coordination
  vercel.json     Vercel same-origin rewrite (/ml-api/* -> Render ML backend)

Backend/
  app.py          Flask + Gunicorn REST API (/health, /status, /predict, /solve-challenge, /scenes)
  requirement.txt Pinned Python & WSGI dependencies
  supabase_schema.sql Postgres table, grants, and RLS policies for Cloud Saved Scenes
  logic/utils.py  SI physics mirror, feature extraction, and In-Distribution bounds
  logic/controller.py Dataset generator, ML trainer, Challenge solver, and inference controller
  models/ml_model.pkl Trained scikit-learn HistGradientBoostingRegressor bundle
  data/saved_scene.json Local saved scenes store fallback

.github/workflows/
  keep-supabase-alive.yml Scheduled ping to keep Supabase free tier active

render.yaml       Render Blueprint config for the Python ML web service
HIG.md            Human Interface Guidelines for the simulator UI
```

## Roadmap

### Phase 1: Core 2D Interactive Physics Lab (Complete)
- Pure SI-unit simulation engine covering 5 mechanics topics.
- Predict Mode, Challenge Mode, Multi-ball collisions, Replay scrubber, and JSON/CSV/WebM export.
- Live LaTeX equations with highlighted computation readouts, live telemetry graphs, and Light/Dark themes.

### Phase 2: Textbook Ideal vs. Real World (Complete)
- Toggleable quadratic air drag (`Fd = 0.5 * rho * Cd * A * v^2`) and wind controls with terminal velocity telemetry.
- Planet and object presets, Ghost comparison modes (`Vacuum`, `Earth`, `Previous Run`), dashed Ghost curve overlay on the live chart, 1-click Demo experiments, URL share, clickable Replay Keyframes with slider track marks, draggable chart scrubbing, and adaptive Light/Dark logo.

### Phase 3: Cloud ML Surrogate, Auth & Saved Scenes (Complete)
- Trained and validated `Backend/models/ml_model.pkl` on SI-unit trajectories across all 5 lessons.
- Deployed `Backend/app.py` to Render via `render.yaml` and `gunicorn`, wired to Vercel via `/ml-api` rewrite in `Frontend/vercel.json` to bypass cross-origin adblocker/CORS blocks.
- Integrated `Frontend/supabase.js` (`Google OAuth`, `Email/Password`, password reveal & recovery) and RLS-protected `public.physics_scenes` storage while keeping Guest Mode open.
