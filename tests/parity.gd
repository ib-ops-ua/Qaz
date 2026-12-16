# Replays tests/fixtures/parity.json with src/engine.gd.
# Run: godot --headless --script tests/parity.gd
extends SceneTree


func _count(steps: Array) -> int:
	var n := 0
	for s in steps:
		if s.has("ev"):
			n += s.ev.size()
		else:
			n += (s.moves.size() if s.has("moves") else 0) + (s.spawns.size() if s.has("spawns") else 0)
	return n


func _init() -> void:
	var levels: Array = JSON.parse_string(FileAccess.get_file_as_string("res://data/levels.json")).levels
	var games: Array = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/parity.json")).games
	var fails := 0
	var checks := 0
	for game in games:
		var lv: Dictionary = (game.level if game.has("level") else levels[int(game.id) - 1]).duplicate(true)
		lv.moves = 40
		var st := M3.create(lv, int(game.seed))
		checks += 1
		if M3.digest(st) != game.start:
			fails += 1
			printerr("start differs: level %d seed %d" % [game.id, game.seed])
			continue
		for a in game.actions:
			var act: Array = a.act
			var r: Dictionary
			if act[0] == "tool":
				r = M3.tool(st, int(act[1]), int(act[2]))
			elif act[0] == "tap":
				r = M3.tap(st, int(act[1]))
			else:
				r = M3.swap(st, int(act[1]), int(act[2]))
			checks += 1
			var mv := M3.find_move(st)
			var want_mv: Array = [] if a.move == null else [int(a.move[0]), int(a.move[1])]
			if r.ok != a.ok or r.steps.size() != int(a.steps) or _count(r.steps) != int(a.events) or M3.digest(st) != a.digest or mv != want_mv:
				fails += 1
				printerr("differs: level %d seed %d action %s" % [game.id, game.seed, str(act)])
				break
		if game.has("celebrate") and game.celebrate != null:
			var c := M3.celebrate(st)
			checks += 1
			if c.steps.size() != int(game.celebrate.steps) or M3.digest(st) != game.celebrate.digest:
				fails += 1
				printerr("celebrate differs: level %d seed %d" % [game.id, game.seed])
	if fails == 0:
		print("PASS parity %d checks" % checks)
	else:
		print("FAIL parity %d of %d" % [fails, checks])
	quit(1 if fails else 0)
