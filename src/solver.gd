## Independent exact cover search. Never reads generator cuts or Board tables.
extends RefCounted

var nodes := 0
var answer := []
var deadline: int

## Only the first empty cell can be the top-left of the next rectangle.
## This removes permutations without excluding any reachable packing.
func solve(items: Array, until: int) -> Array:
	nodes = 0
	deadline = until
	answer = []
	answer.resize(items.size())
	answer.fill(-1)
	return answer if _visit(items, 0) else []

func _visit(items: Array, used: int) -> bool:
	nodes += 1
	if nodes > 4096 or Time.get_ticks_usec() >= deadline:
		return false
	if used == 65535:
		return not answer.has(-1)
	var cell := 0
	while used & (1 << cell):
		cell += 1
	for i in items.size():
		var part: Array = items[i]
		if answer[i] != -1:
			continue
		for turn in (1 if part[0] == part[1] else 2):
			var w: int = part[turn]
			var h: int = part[1-turn]
			var x := cell % 4
			var y := cell / 4
			if x+w > 4 or y+h > 4:
				continue
			if part[2] != -1 and (y/2 != part[2] or (y+h-1)/2 != part[2]):
				continue
			var bits := 0
			for dx in w:
				for dy in h:
					bits |= 1 << (cell + dx + 4*dy)
			if not (bits & used):
				answer[i] = cell + turn*16
				if _visit(items, used | bits):
					return true
				answer[i] = -1
	return false
