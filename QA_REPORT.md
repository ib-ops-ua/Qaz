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
