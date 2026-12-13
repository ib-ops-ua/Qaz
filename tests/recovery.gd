## Dedicated migration fixtures, isolated from user saves.
extends SceneTree

const Saves = preload("res://src/saves.gd")
const Generator = preload("res://src/generator.gd")

func fixture(path: String, data: Array):
	var line := JSON.stringify(data)
	var file := FileAccess.open(path,FileAccess.WRITE)
	file.store_line(line.sha256_text())
	file.store_line(line)
	file.close()

func _init():
	var saves = Saves.new()
	saves.prefix = "user://migration-test-"
	# Start each migration trial with empty test slots, even on repeat runs.
	for suffix in ["0","1","0.tmp","1.tmp"]:
		if FileAccess.file_exists(saves.prefix+suffix):
			assert(DirAccess.remove_absolute(saves.prefix+suffix)==OK)
	for stage in range(1,241):
		var level = Generator.make(stage,0)
		var moves = level.solution.duplicate()
		moves[4] = -1
		moves[5] = -1
		assert(level.fallback)
		assert(saves.write(level,69,moves))
		var state = saves.read()
		assert(state.level.fallback and state.level.items==level.items)
		assert(state.moves==moves and state.language==69 and state.level.stage==stage)
		var bad = [2,saves.revision+1,stage,0]+moves
		for item in level.items:
			bad.append_array(item)
		bad.append_array(level.solution)
		bad.append_array([level.theme,1])
		# Valid checksums cannot make oversized shapes or overlapping hints legal.
		if stage%2==0:
			bad[10] = 100
		else:
			bad[34] = bad[35]
		fixture(saves.prefix+str((saves.revision+1)%2),bad)
		assert(saves.read().level.stage==stage and saves.revision==stage)
	var normal = Generator.make(8,50000,true)
	fixture(saves.prefix+"1",[1,501,8,1]+normal.solution)
	fixture(saves.prefix+"0.tmp",[1,502,9,0]+normal.solution)
	var legacy = saves.read()
	assert(legacy.level.stage==8 and legacy.language==1)
	assert(saves.write(legacy.level,2,legacy.moves))
	assert(saves.read().language==2 and saves.revision==502)
	print("PASS 240 forced fallback reloads, 240 malformed snapshots, interrupted v1 migration")
	quit()
