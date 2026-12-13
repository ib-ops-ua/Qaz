## Run headless. Save fixtures use an isolated prefix, never the live profile.
extends SceneTree

const Generator = preload("res://src/generator.gd")
const Board = preload("res://src/board.gd")
const Saves = preload("res://src/saves.gd")

func _init():
	var csv := FileAccess.open("res://build/results.csv",FileAccess.WRITE)
	csv.store_line("seed,total_us,solver_us,nodes,solved,fallback")
	var catalog := []
	var old_items := []
	var saves = Saves.new()
	saves.prefix = "user://check-"
	for stage in range(1,10001):
		var start := Time.get_ticks_usec()
		var level = Generator.make(stage)
		var elapsed := Time.get_ticks_usec()-start
		assert(level.sprites.all(func(id): return level.sprites.count(id)==1))
		for i in 6:
			var a = level.items[i]
			var key := 10*maxi(a[0],a[1])+mini(a[0],a[1])
			assert(level.sprites[i] in Generator.ART[key])
		var solved := Board.occupied(level,level.solution)==Board.FULL
		csv.store_csv_line([str(stage),str(elapsed),str(level.solve_us),
			str(level.nodes),str(solved),str(level.fallback)])
		if not solved or level.fallback:
			printerr("Generation failed at ",stage)
			quit(1)
			return
		if stage <= 480:
			assert(Generator.make(stage).items==level.items)
			assert(Board.footprint([2,1,0],3,false)==0)
			assert(Board.footprint([2,1,0],3,true)==136)
			assert(Board.footprint([2,1,0],8,false)==0)
			var invalid = level.solution.duplicate()
			invalid[1] = invalid[0]
			assert(Board.occupied(level,invalid)<0)
			assert(saves.write(level,0,level.solution))
			assert(saves.write(level,1,level.solution))
			var damaged = FileAccess.open(saves.prefix+"0",FileAccess.WRITE)
			damaged.store_string("broken")
			damaged.close()
			var recovered = Saves.new()
			recovered.prefix = saves.prefix
			var state = recovered.read()
			assert(state.level.stage==stage and state.language==0 and state.moves==level.solution)
			assert(state.level.sprites==level.sprites)
			level.erase("solve_us")
			catalog.append(level)
			old_items.append(Generator.make(stage,50000,true).items)
	var old := FileAccess.open("res://build/legacy.json",FileAccess.WRITE)
	old.store_string(JSON.stringify(old_items))
	assert(Generator.make(1,0).fallback)
	assert(Generator.Solver.new().solve([[1,1,-1]],Time.get_ticks_usec()+50000).is_empty())
	var out := FileAccess.open("res://build/levels.json",FileAccess.WRITE)
	out.store_string(JSON.stringify(catalog))
	print("PASS 10000 seeds, 480 save/rotation/collision/sort cases")
	quit()
