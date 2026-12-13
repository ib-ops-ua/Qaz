# Dependency boundaries
Game owns selection and undo. Saves restores a seed through Generator. Generator compiles legal footprints via Board and independently requests an exact cover from Solver. Board replays the witness. Neither Board nor Solver accesses disk, UI, time-dependent rewards or networking. Solver reads a clock solely to bound search.

The test harness exports a verified catalog. Web consumes its indexed masks without reimplementing rotations or region rules. Its layout, gesture adapter and browser storage are preview-specific. Changes to move encoding require both clients and fixtures to be updated together.
