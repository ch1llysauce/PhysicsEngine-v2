---
name: ml-physics-pipeline
description: Workflow for training, validating, and serving Backend/models/ml_model.pkl through Backend/app.py and Frontend/api.js. Use when implementing ML prediction comparison or inverse parameter estimation in the backend.
---

# ML Physics Pipeline

Follow this workflow when building or updating the Python ML backend for `PhysicsEngine-v2`.

## Steps

1. **Match Frontend SI Schema**
   - Align feature and target units strictly with `Frontend/physics.js` (meters, seconds, m/s, m/s², kg, dimensionless restitution/friction).
   - Never train or predict on pixel coordinates.

2. **Train & Evaluate Honestly**
   - Generate or load reproducible training/validation splits from analytical or simulated physics runs.
   - Log real validation metrics (MAE / RMSE in meters or SI units) when saving `Backend/models/ml_model.pkl`.
   - Pin dependencies in `Backend/requirement.txt`.

3. **Expose Clean API Endpoints in `Backend/app.py`**
   - Provide `/health`, `/predict`, and `/scenes` endpoints with clear JSON schemas and input validation.
   - Enable CORS only for local frontend origins during development.

4. **Integrate in `Frontend/api.js`**
   - Handle backend offline/unavailable states gracefully so the pure-JS simulator still works even when Python is not running.
   - Display ML predictions alongside actual physics and user predictions with honest error metrics.

5. **Verify End-to-End**
   - Test `Backend/app.py` endpoints with sample payloads and verify `Frontend/api.js` handles both valid responses and connection failures cleanly.
