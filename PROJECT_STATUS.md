# 2.3.0 • Functional prototype in development
Native and HTML gameplay, adjustable layouts, 74 draft localizations and verified generation. See [QA](QA_REPORT.md), [screenshots](screenshots/), [test build](preview/PerfectOrder.html), [PR 1](https://github.com/ib-ops-ua/Qaz/pull/1) and [implementation](https://github.com/ib-ops-ua/Qaz/commit/0a11b0a3e41f6276646245111964149f808d8601). File inventory is in CODE_MAP.md and the PR diff. The draft stays separate from main.
Pending device QA, language review, independent code review, balance, world progression, monetization and release AAB. Android debug outputs are per-run artifacts. Measure APK bytes from the actual package, not the artifact archive. No device FPS or RAM results. Cost 0 UAH. Start with TASKS.md.

0.1.1 adds exact native board snapshots including fallback items. Local checks passed. The earlier 0.1.0 Android run 49039293142 produced a signed debug APK (57,583,023 bytes). Debug signing is ephemeral. Do not assume in-place upgrades across CI builds.

13.12.2026 • Input and retention audit for 3d06091 in reports/audit. Baseline checks passed. Gameplay unchanged. Prioritize hint correctness and gesture cancellation before retention experiments. No device or human study results.

0.1.2 • Fixed audit findings in both clients. QA_REPORT.md and reports/0.1.2 describe the retest. New files are mapped in CODE_MAP.md. Native physical testing and human playtests are pending. No paid resources used.

0.1.3 • Shared original Blender miniatures and illustrated board skins. Test QA 013 separately from earlier saves. Next validate legibility, touch feedback and startup memory on low-end hardware.

2.0.0 QA • First playable redesign. Picnic and Workshop share stable footprint families. Progress on victory is the position inside each 20-stage block. Existing three-stage theme alternation remains. No new inventory, currencies or external services. Eight further themes, evolving scenes and physical device tests are pending. See QA_REPORT.md.

2.1.0 QA • Reviewed brief in docs/QA-2.1-UA.md. Updated both clients and the generator. Results in QA_REPORT.md. Standard QA releases have separate storage. Purchases remain disabled. Eight additional themes, richer interactive room building and user tests remain future work.

2.2.0 QA • Local garden and daily bolt round, six score collectibles, 480 bundled stages and v4 native saves. Tap the star total to return to the garden. Gear opens language, sound and fold controls. See QA_REPORT.md. Android QA 220 has separate app storage.

2.3.0 QA • Folded layouts follow rotation, automatic garden offers the current level, and one validated undo survives a restart. Web tabs compare saved revisions. QA 230 has isolated storage. Hardware hinge placement, very small targets, Web Locks availability and human testing remain open. See QA_REPORT.md.
