## Two independent generations. A torn write can only damage the inactive slot.
## File contents are data, never executable resources. See tests/check.gd.
extends RefCounted

const Daily = preload("res://src/daily.gd")
const COPY = preload("res://strings.json")
const Generator = preload("res://src/generator.gd")
const Board = preload("res://src/board.gd")
var prefix := "user://pack-v1-"
var revision := 0

## V2 uses flat integers, including the exact six pieces and a verified witness.
## A save must survive changes to the generator, RNG or search time budget.
func restore_level(data: Array) -> Dictionary:
	if data[0]==1 and data.size()==10:
		# V1 stored only the seed. Upgrade lazily on the next successful move.
		return Generator.make(data[2],50000,true)
	if ((data[0]==4 and data.size()==50) or (data[0]==5 and data.size()==56)) and Daily.valid(data.slice(42,50)):
		data = data.slice(0,42)
		data[0] = 3
	if data[0] not in [2,3] or data.size()!=42 or data[40] not in [0,1] or data[41] not in [0,1]:
		return {}
	var items := []
	var designs := []
	var area := 0
	for index in range(10,34,4):
		var item := data.slice(index,index+4)
		if item[0]<1 or item[0]>4 or item[1]<1 or item[1]>4:
			return {}
		if item[2] not in [-1,0,1] or item[3]<0 or item[3]>=15 or item[3] in designs:
			return {}
		designs.append(item[3])
		items.append(item)
		area += item[0]*item[1]
	if area!=16:
		return {}
	var level := {"stage":data[2],"items":items,"tables":Generator.tables_for(items),
		"solution":data.slice(34,40),"theme":data[40],"fallback":bool(data[41])}
	if Board.occupied(level,level.solution)!=Board.FULL:
		return {}
	level.sprites = Generator.visuals(items,level.stage)
	return level

## A single undo record is optional. Never restore an overlapping or unrelated board.
func valid_undo(level: Dictionary, moves: Array, prior: Array) -> bool:
	if Board.occupied(level,prior)<0 or Board.occupied(level,prior)==Board.FULL:
		return false
	var changed := 0
	for i in 6:
		if moves[i]!=prior[i]:
			if moves[i]!=-1 and prior[i]!=-1:
				return false
			changed += 1
	return changed==1

## Return the newest verified state. Reject detached revisions and invalid moves.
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
		if typeof(data) != TYPE_ARRAY or data.size() not in [10,42,50,56]:
			continue
		if not data.all(func(v): return typeof(v) in [TYPE_INT,TYPE_FLOAT] and abs(v)<=9007199254740991 and v==int(v)):
			continue
		data = data.map(func(v): return int(v))
		if data[1]%2!=slot or data[1]<=revision or data[2]<1 or data[2]>100000000 or data[3]<(-1 if data[0] in [3,4,5] else 0) or data[3]>=COPY.data.size():
			continue
		var moves = data.slice(4,10)
		var level = restore_level(data)
		if not level.is_empty() and Board.occupied(level,moves)>=0:
			revision = int(data[1])
			var prior: Array = data.slice(50) if data[0]==5 else []
			best = {"daily":data.slice(42,50) if data[0]>=4 else Daily.initial(),
				"level":level,"moves":moves,"language":int(data[3]),
				"undo":prior if valid_undo(level,moves,prior) else []}
	return best

## Close before rename so an incomplete temporary file is never selected.
func write(level: Dictionary, language: int, moves: Array, daily: Array = [0,0,0,0,1,0,0,0], prior: Array = []) -> bool:
	var path := prefix + str((revision+1)%2)
	if language< -1 or language>=COPY.data.size() or Board.occupied(level,moves)<0:
		return false
	## V3 reserves -1 for following the OS. Older IDs remain explicit.
	var data := [4,revision+1,level.stage,language]+moves
	for item in level.items:
		data.append_array(item)
	data.append_array(level.solution)
	data.append_array([level.theme,int(level.fallback)])
	data.append_array(daily)
	if valid_undo(level,moves,prior):
		data[0] = 5
		data.append_array(prior)
	if restore_level(data).is_empty():
		return false
	var line := JSON.stringify(data)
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
