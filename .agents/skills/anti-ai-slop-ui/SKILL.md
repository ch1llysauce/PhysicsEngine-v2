---
name: anti-ai-slop-ui
description: Design and audit web simulator interfaces without generic AI-generated clutter. Use when styling or redesigning Frontend/index.html, Frontend/style.css, Frontend/ui.js, or Frontend/draw.js.
---

# Anti-AI-Slop UI Craft

Apply this checklist whenever building or reviewing simulator UI and canvas visuals.

## Checklist

1. **Prioritize the Simulation Canvas**
   - Keep the canvas and its direct playback/predict controls immediately visible above the fold.
   - Avoid oversized headers, decorative marketing cards, or redundant explanatory paragraphs.

2. **Eliminate Generic AI Aesthetic Tropes**
   - Reject gratuitous multi-color gradients, glassmorphism blur stacks, emoji-stuffed headings, and oversized rounded pill cards around every small label.
   - Reserve accent colors for semantic meaning only:
     - Blue/Cyan: active motion & velocity vectors
     - Amber: net acceleration / forces / user prediction pin
     - Emerald: target zone / verified accuracy / pass state
     - Rose/Red: errors / missed target / destructive reset

3. **Data & Telemetry Clarity**
   - Display explicit SI units (`m`, `m/s`, `m/s²`, `J`, `s`) on every input and readout.
   - Keep numeric readouts fixed-precision (`toFixed(2)`) and monospace so values stay readable while animating.
   - Keep canvas overlays minimal and non-overlapping (one concise readout near the object; detailed numbers in the Telemetry card).
   - Avoid em dashes in UI copy, tooltips, and status messages; use periods, colons, or parentheses instead.

4. **Verification**
   - Check that every element ID referenced in `Frontend/main.js` and `Frontend/ui.js` exists.
   - Verify keyboard/mouse usability and responsive collapse below `980px` width.
