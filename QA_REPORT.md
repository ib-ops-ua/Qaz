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

## 2.1.0 • 13 December 2026
Reference 2.0.0 at bfe762a. Ran bash tools/check.sh, node tests/audit_canvas.js and node tests/web.js --frames. No changes to the older builds. Geometry changes only for newly generated play. Local results before Android export

| Measure | 2.0 | 2.1 |
|---|---:|---:|
| First hint center as suggested |44/240|240/240|
| Four diagonal offsets ±8 |383/960|960/960|
| Largest first in tray order |240|122|
| Largest first with reversed ties |240|166|
| Shape/zone multisets |27|193|
| Levels with duplicate artwork |25|0|
| Short side below 8 px in 240×320 simulation |257/1440|0/1440|

Inputs tested in headless Godot and portable client. Both passed 240 hint drags and the center and offset trials. Native and web passed 240 stages, 74 language selections, orientation and recovery tests. The 240 legacy item arrays matched the previous bundle. 10,000 generator seeds checked. All 15,702 distinct openings covered including 10,444 that admit completion. Four accidental-action scenarios each passed across 240 levels. Pixel counts use isolated artwork, alpha ≥128, integer-rounded display dimensions. They do not measure visual acuity. 102 Canvas frames, not device screenshots. Test physical phones, translated copy, actual learning and retention separately. Milestones currently decorate a reward shelf, not a full interactive room.

## 2.1.1 • Device locale regression

Run bash tools/check.sh, then node tests/locale_matrix.js with @napi-rs/canvas and Noto fonts. Both clients passed 240 auto/manual cycles each and 74 manual selections. The Canvas test covers 74 locales × 5 layouts × 5 states (1, 3, 5, victory on 20, menu). It saved 94 captures in build/i18n. After type fitting and shorter Armenian and Greek prompts, no measured text exceeded its supplied width by more than one logical pixel. Sampled RTL order visually. This does not validate glyph coverage on Android or translation accuracy. Retest with physical Android Settings changes and native readers.

## 2.2.0 • Garden and visual refresh

- Godot src/daily.gd and web/daily.js count distinct local calendar days. Visits award 10 to 40 stars on a seven-visit cycle. Each win adds 5. The optional six bolts award 15 once per date. No purchase, wager, ads, time pressure or network. The score shelf in settings unlocks one icon per 50 stars through 300.
- The current pot needs consecutive days. A missed date or a completed cycle restarts at one. Stars, visit counter, best growth, levels and completed tree count persist. Up to three planted trees are drawn alongside the count. The offline clock cannot detect deliberate forward changes. Earlier dates are ignored until the saved high date is passed.
- Native snapshots include the eight garden fields alongside the board and still read v1 through v3. Web keeps both save slots and the old catalog. Check scripts with bash tools/check.sh. The native generator continues beyond stage 480. HTML replays after stage 480.
- Local checks include 480 level completions per client, 240 simulated dates per implementation, 1440 bolt saves and restores each, repeated taps, two 99-day rollovers, missed dates and 240 native input rounds. Canvas captures use simulated calendar dates. Neither physical Android rendering nor retention with players has been measured. Check Android system font fallbacks, watch for clock changes and assess whether children understand the bonus button before release.

## 2.3.0 • Critical regressions from 2.2.0

Run bash tools/check.sh with Godot 4.7.2 and Node 20+. See tests/native.gd, tests/garden.js, tests/regression.js and tests/web.js. No new runtime dependency. Existing scoring, free hints and daily rewards are unchanged.

* src/layout.gd, src/game.gd and web/layout.js, draw.js, start.js derive the separator from orientation. Rotated Flip at 915×412 now leaves 28.0% margin instead of 82.7%. HTML action height is 52.7 CSS pixels, up from 20.6. Book at 740×884 leaves 33.6% instead of 47.7%. At 240×320 the main actions grew from 29.7 to 41.1 pixels. Cells still measure 27.2 pixels. See screenshots/flip-comparison.jpg (old above new).
* The garden has separate level and bolt buttons. Duplicate taps after resuming or closing the language menu are filtered. The level shortcut preserves the board. Native saves in src/saves.gd accept old formats and optionally include a single validated v5 undo snapshot. Undo cannot cross a win.
* web/play.js compares both revision and stored content before writing. A stale gesture is cancelled. Web Locks serialize concurrent commits where supported. A conflicting writer adopts saved progress and reports a save error. Without Web Locks, simultaneous writes are still possible between the comparison and the write. No cross-device sync.
* Offline Canvas rerun with @napi-rs/canvas, 74 locale choices × 12 viewports, 4,464 captures including 888 sequences of settings, language menu, garden, bolts, hint, placement and undo. Sampled frames reviewed visually. Rendered wins were staged. Separate solver checked 31,800 opening placements with zero hint mismatches.
* Before release, check actual hinges, touch precision, Android lifecycle and older phones. These are simulated viewport and headless tests. The debug package qa230 has its own storage and cannot migrate qa220 data.

Local suite passed 10,000 generation seeds, 480 stages per client, 240 native restart snapshot cycles with one new node, 240 web conflict scenarios plus 240 queued writer pairs. The independent pointer probe recorded zero unexpected moves across 480 trials each of cancellation, rotation, secondary touch, duplicate and delayed taps.
