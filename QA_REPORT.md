# 0.1.0 • 13.12.2026
Local Linux, Godot 4.7.2 headless and Node. Implementation 0a11b0a. Reproduce via TESTING_GUIDE.md.

| Suite | Observed |
|---|---|
| Generator | 10,000 seeds, all solved and replayed, zero fallbacks in the sweep |
| Timings in microseconds | generation including verification median 67, p95 102, max 1199. Solver median 8, p95 15, max 101 |
| Negative cases | Forced timeout and unsolvable input. 240 cycles of overlap, boundary, zone, rotation and corrupted newest save |
| Native | 240 stage walkthrough, reload, 70 locale round trips, 40 layout calculations, side tray and flip input |
| Portable | 240 stage walkthrough, drag, undo, replay, 70 locale round trips, 40 layout calculations, book and flip transitions |
| Visual inspection | Canvas offscreen frames in screenshots/. Initial empty-profile warning and missing CJK fallback corrected. No device screenshots |

Raw results in reports/results.csv. Nodes measure search effort. Distinct seeds can have equivalent board geometry. Layout tests simulate sizes and rotations with input events, without real sensors. Node harness supplies browser interfaces. Physical browser rendering, installation, insets, audio quality, memory use, FPS and accessibility are unverified. A passing exact-cover test does not validate game balance or retention.

## 0.1.1 • Recovery regression
All baseline suites repeated locally. The new tests/recovery.gd ran 240 forced timeouts with partially filled boards and 240 malformed records with valid checksums. Older valid slots won every recovery. A legacy v1 fixture survived an interrupted write and migrated to v2. No physical power-loss test was performed.

## 0.1.2 • 13.12.2026
Local regression run on Godot 4.7.2 and Node. Baseline tests passed again. Both clients found a full continuation for all 6,292 viable first placements. Both recognized the remaining 3,238 dead ends. Tested bounded search interruption without a forced removal. Godot also tested 1,440 prefixes.

Four controlled actions repeated across 240 stages no longer triggered the unintended effects in the audit. The second tap, cancelled removal swipe, press below Undo and off-button advance each changed the wrong state 0 times. No claim about real-world error rates. See reports/0.1.2 for the new logs and reports/audit for the 0.1.1 baseline.

Captured 95 Canvas frames. Measured labels before Canvas width limiting in 70 locales at stages 1, 3 and 4. All 210 screens fit the configured bounds after wrapping and font sizing in the local environment. Check on actual devices before release.

## 0.1.3 • 13 December 2026
Local tools/check.sh passed including 10,000 seeds, 240 playable levels per client, both atlas dimensions in Godot, 70 locale choices and 40 sizing cases. tests/web.js --frames and tests/audit_canvas.js ran with decoded sheets. 95 Canvas frames including compact, book, flip and RTL. Zero unexpected actions in each of four 240-seed input trials. Inspected representative screenshots. Screenshots represent HTML Canvas, not native Android. No retention, GPU or physical foldable measurements. Check tiny three-cell items and hinge clearance on device next.

## 2.0.0 • 13 December 2026
Local tools/check.sh passed 10,000 seeds including sprite family checks, 240 stages per client, 240 restored sprite maps, 70 locale selections and 40 layout cases. Added 240 timed browser closures with idle checks plus native closing timer assertions. Four accidental input cases repeated across 240 seeds. The two clients use the same exported geometry, with separate layouts. Offscreen Canvas frames are visual evidence for the HTML version only. No human study or physical Android performance result. The QA install intentionally cannot access older packages.
