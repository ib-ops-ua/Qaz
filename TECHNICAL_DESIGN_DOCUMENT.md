# Contracts and failure modes
Bit y*4+x identifies a square. Move 16*t+y*4+x encodes quarter turn t and a top-left anchor. Table entries are nonzero only for in-bounds, correctly sorted placements. A collision is a nonempty intersection with the accumulated mask. All legal placements are reachable from an empty tray in any order since pieces can be lifted freely.

The generator samples two pre-tiled shelves with a private seeded RNG and shuffles orientations and order. The search expands only the first uncovered square, bounded by 4096 nodes and a 50 ms search budget. The budget excludes table construction and a single verified fallback. Difficulty proxy is nodes visited. It is not calibrated to humans.

Native format v1 uses a hash line and a JSON tuple (version, revision, stage, language, six moves). Rotation in the tray is transient. Write the inactive slot through a temporary file. On startup select the greatest valid revision. Pin engine and generator for replay. A timeout fallback is not persisted independently, so a retry can invalidate that stage. Before shipping, persist the puzzle descriptor and migrate both slots together. No purchase or reward state exists.
