# Where to edit
* src/board.gd — footprint bounds and occupancy replay.
* src/generator.gd — shelf catalog, stage seed, themes and fallback.
* src/solver.gd — exact cover recursion with no dependency on Board.
* src/saves.gd — slot validation, checksums and commit.
* game.tscn and src/game.gd — native input, drawn interface, pulse and tone.
* strings.json — 70 generated locale records from localization/catalog.txt.
* web/play.js, draw.js, start.js — portable controller, renderer and browser adapter.
* tests/check.gd, native.gd, web.js — generation, native gestures and portable walkthrough.
* tools/check.sh and web/build.js — local gate and single-file assembly.
* src/hints.gd and web/hints.js — solve the current position and minimize removals.
* src/language.gd and web/layout.js — first-launch locale matching with a fallback to en-US.
* tests/hints.gd, tests/audit_input.gd and tests/web.js — regression coverage. Run bash tools/check.sh.

tools/miniatures.py creates art/miniatures.webp (6 columns, 160 px per cell, IDs 0–14 picnic, 15–29 workshop, then decoration). tools/skin.js creates art/skin.webp (two 600 px columns with backdrop, case and four cells). Both clients select a region from these textures at draw time.
