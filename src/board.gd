## Pure rules. Row-major bits fit in 16 bits. Tests replay every solver witness.
extends RefCounted

const SIDE := 4
const FULL := 65535

## A zero footprint is always illegal. Zone -1 permits either compartment.
static func footprint(item: Array, anchor: int, turned: bool) -> int:
	if anchor < 0 or anchor >= SIDE * SIDE:
		return 0
	var width: int = item[int(turned)]
	var height: int = item[1 - int(turned)]
	if anchor % SIDE + width > SIDE or anchor / SIDE + height > SIDE:
		return 0
	var mask := 0
	for row in range(height):
		var start := anchor + row * SIDE
		if item[2] >= 0 and start / 8 != item[2]:
			return 0
		mask |= ((1 << width) - 1) << start
	return mask

## Recompute occupancy from trusted move tables. -1 means tray, -2 corrupt.
static func occupied(level: Dictionary, moves: Array) -> int:
	if moves.size() != level.items.size():
		return -2
	var used := 0
	for i in moves.size():
		var move = moves[i]
		if typeof(move) != TYPE_INT or move < -1 or move >= 32:
			return -2
		if move == -1:
			continue
		var mask: int = level.tables[i][move]
		if mask == 0 or mask & used:
			return -2
		used |= mask
	return used
