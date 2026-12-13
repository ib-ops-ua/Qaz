# Internal API
Generator.make(stage, budget_us) expects a positive integer. Returns items [width,height,zone,design], tables, solution, timing, nodes, stage, fallback and theme. Zone -1 is unrestricted.
Board.footprint(item,anchor,turned) returns zero for illegal geometry. Board.occupied(level,moves) expects six integer indexes, uses -1 for tray and returns -2 for invalid input or a 16-bit mask.
Solver.new().solve(items,absolute_deadline_us) returns move indexes or an empty array on failure or timeout.
Saves.read() initializes revision and returns a dictionary or empty state. Call before write(stage,language,moves), which reports success as bool.
