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

2.0.0 uses src/generator.gd visuals() to derive level.sprites from shape families. src/saves.gd reconstructs them from the existing six descriptors. tests/check.gd exports the same choices for Canvas. Each 720×720 object sheet has 16 regions of 180×180 px. art/icons.webp holds the Blender lamp and star only, packed by tools/icons.js. The 560×560 postcard texture has one landscape per half. The old miniature sheet is excluded from Android and the preview.

2.1 • src/generator.gd preserves seed-only loads with legacy=true. web/build.js compacts old IDs using tables indexed by geometry. web/play.js keeps old snapshots until advance. tests/balance.js checks largest-first outcomes, distinct designs and old save recovery. tests/audit_input.gd and tests/web.js exercise the first suggested mask on every level.
