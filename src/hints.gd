## Find a completion that keeps every placed parcel. The independent solver
## still validates generation. Here we use the legal moves for the actual board.
extends RefCounted

const Board = preload("res://src/board.gd")
var deadline: int
var interrupted := false

## Only a proof of impossibility allows a removal suggestion. Search the
## smallest removal sets first, so the player always keeps maximum progress.
func suggest(level: Dictionary, moves: Array, budget_us := 50000) -> Dictionary:
	deadline = Time.get_ticks_usec()+budget_us
	interrupted = false
	var placed := 0
	for i in 6:
		if moves[i]>=0:
			placed |= 1<<i
	for count in range(7):
		for removed in 64:
			if (removed & placed)!=removed or String.num_int64(removed,2).count("1")!=count:
				continue
			var plan := moves.duplicate()
			for i in 6:
				if removed & (1<<i):
					plan[i] = -1
			if _complete(level.tables,plan,Board.occupied(level,plan)):
				if removed:
					for i in 6:
						if removed & (1<<i):
							return {"remove":i}
				return {"plan":plan}
			if interrupted:
				return {}
	return {}

## The first unfilled square must anchor one of the remaining rectangles.
## Each recursion fills at least one square, depth is bounded by six.
func _complete(tables: Array, plan: Array, used: int) -> bool:
	if Time.get_ticks_usec()>=deadline:
		interrupted = true
		return false
	if used==Board.FULL:
		return true
	var cell := 0
	while used & (1<<cell):
		cell += 1
	for i in 6:
		if plan[i]>=0:
			continue
		for move in [cell,cell+16]:
			var mask: int = tables[i][move]
			if not mask or mask & used:
				continue
			plan[i] = move
			if _complete(tables,plan,used|mask):
				return true
			plan[i] = -1
			if interrupted:
				return false
	return false
