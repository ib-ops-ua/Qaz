# Repeatable checks
Run bash tools/check.sh with Godot 4.7.2 and Node 20+. A timeout, script error, absent PASS marker, stale catalog, unsolved seed or unexpected fallback fails the gate. Inspect build/results.csv. Optional node tests/web.js --frames uses @napi-rs/canvas and installed Noto fonts to regenerate preview captures.

For manual QA try moving a parcel through an occupied cell, returning it, undoing, switching languages with a partial board, rotating while dragging and reopening offline. Expect no overlap, duplicate or lost piece. Follow DEVICE_SUPPORT.md for device tests.
