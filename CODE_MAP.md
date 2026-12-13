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
