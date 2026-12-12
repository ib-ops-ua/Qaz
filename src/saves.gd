## Two independent generations. A torn write can only damage the inactive slot.
## File contents are data, never executable resources. See tests/check.gd.
extends RefCounted

const Generator = preload("res://src/generator.gd")
const Board = preload("res://src/board.gd")
var prefix := "user://pack-v1-"
var revision := 0

## Return the newest verified state after replaying its moves against its seed.
func read() -> Dictionary:
	var best := {}
	revision = 0
	for slot in 2:
		var path := prefix + str(slot)
		if not FileAccess.file_exists(path):
			continue
		var file := FileAccess.open(path, FileAccess.READ)
		if not file or file.get_length() > 4096:
			continue
		var sum := file.get_line()
		var line := file.get_line()
		if sum != line.sha256_text():
			continue
		var data = JSON.parse_string(line)
		if typeof(data) != TYPE_ARRAY or data.size() != 10:
			continue
		if not data.all(func(v): return typeof(v) in [TYPE_INT,TYPE_FLOAT] and v==int(v)):
			continue
		if data[0]!=1 or data[1]<=revision or data[2]<1 or data[2]>100000000 or int(data[3]) not in [0,1]:
			continue
		var moves = data.slice(4).map(func(v): return int(v))
		var level = Generator.make(int(data[2]))
		if Board.occupied(level,moves) >= 0:
			revision = int(data[1])
			best = {"level":level,"moves":moves,"language":int(data[3])}
	return best

## Close before rename so an incomplete temporary file is never selected.
func write(stage: int, language: int, moves: Array) -> bool:
	var path := prefix + str((revision+1)%2)
	var line := JSON.stringify([1,revision+1,stage,language]+moves)
	var file := FileAccess.open(path+".tmp", FileAccess.WRITE)
	if not file:
		return false
	file.store_line(line.sha256_text())
	file.store_line(line)
	file.flush()
	var ok := file.get_error()==OK
	file.close()
	if not ok or DirAccess.rename_absolute(path+".tmp",path)!=OK:
		return false
	revision += 1
	return true
