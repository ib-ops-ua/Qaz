## Deterministic packing catalog. Each row describes a tiling of a 4x2 shelf.
## Exported move tables let the offline preview consume the same legal geometry.
extends RefCounted

const Board = preload("res://src/board.gd")
const Solver = preload("res://src/solver.gd")
const SHELVES = [
	[[2,2],[2,1],[2,1]], [[3,1],[3,1],[1,2]],
	[[2,2],[1,2],[1,2]], [[3,2],[1,1],[1,1]],
	[[4,1],[3,1],[1,1]], [[4,1],[2,1],[2,1]]
]

## Seed is also the stage number. The first two stages teach free packing.
static func make(stage: int, budget_us := 50000, legacy := false) -> Dictionary:
	var rng := RandomNumberGenerator.new()
	rng.seed = stage
	var items := []
	var ids := range(15)
	for shelf in 2:
		var pattern: Array = SHELVES[0 if stage == 1 else rng.randi_range(0,5)]
		for shape in pattern:
			var turn := 0 if stage == 1 else rng.randi_range(0,1)
			var design = ids.pop_at(rng.randi_range(0,ids.size()-1))
			items.insert(rng.randi_range(0,items.size()), [
				shape[turn],shape[1-turn],shelf if stage >= 3 else -1,design])
	# Releasing constraints cannot invalidate a shelf tiling. A pair of
	# triple strips can exhaust the sprite pool, so replace one complete
	# 4x2 compartment before removing its constraints. Leave old seeds intact.
	if not legacy and stage>=3:
		if items.filter(func(a): return maxi(a[0],a[1])==3 and mini(a[0],a[1])==1).size()>2:
			var shelf: int = 0 if items.filter(func(a): return a[2]==0 and a[0]*a[1]==3).size()==2 else 1
			var replacement: Array = SHELVES[[0,3,5][stage%3]]
			var j := 0
			for item in items:
				if item[2]==shelf:
					item[0] = replacement[j][0]
					item[1] = replacement[j][1]
					j += 1
		# Free pieces can bridge both compartments. Vary their number and
		# position without coupling the generator to any player's strategy.
		if stage>=5 and stage%7!=0:
			for i in range(1+rng.randi_range(0,4)):
				items[i][2] = -1
	var level := _verify(items, budget_us)
	level.fallback = level.solution.is_empty()
	if level.fallback:
		# Six fixed pieces with a known witness. No unbounded regeneration.
		level = _verify([[2,2,0,0],[2,1,0,1],[2,1,0,2],
			[2,2,1,3],[2,1,1,4],[2,1,1,5]], 50000)
		level.solution = [0,2,6,8,10,14]
		level.fallback = true
	level.stage = stage
	level.sprites = visuals(level.items,stage)
	level.theme = ((stage-1)/3) % 2
	return level

## Rebuild masks from bounded dimensions. Never deserialize move tables.
static func tables_for(items: Array) -> Array:
	var tables := []
	for item in items:
		var moves := []
		for index in 32:
			moves.append(Board.footprint(item,index%16,index>=16))
		tables.append(moves)
	return tables

## Replay the independent solution through production rules before use.
static func _verify(items: Array, budget: int) -> Dictionary:
	var tables := tables_for(items)
	var solver = Solver.new()
	var start := Time.get_ticks_usec()
	var solution = solver.solve(items,start+budget)
	var level := {"items":items,"tables":tables,"solution":solution,
		"nodes":solver.nodes,"solve_us":Time.get_ticks_usec()-start}
	if Board.occupied(level,solution) != Board.FULL:
		level.solution = []
	return level

## The saved design seed stays untouched. Map each shape to a stable sprite
## family, even when restoring snapshots produced by the original catalog.
const ART = {11:[0,1,2,3],21:[4,5,6,7],22:[8,9],31:[10,11],41:[12,13],32:[14,15]}

static func visuals(items: Array, stage: int) -> Array:
	var result := []
	var count := {}
	for item in items:
		var key := 10*maxi(item[0],item[1])+mini(item[0],item[1])
		var choices: Array = ART.get(key,[0])
		var offset: int = count.get(key,0)
		result.append(choices[(stage-1+offset)%choices.size()])
		count[key] = offset+1
	return result
