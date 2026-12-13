## Verify every distinct legal opening and every prefix of the known solutions.
extends SceneTree
const Generator = preload("res://src/generator.gd")
const Board = preload("res://src/board.gd")
const Hints = preload("res://src/hints.gd")

func _init():
	var viable := 0
	var blocked := 0
	for stage in range(1,241):
		var level = Generator.make(stage)
		for i in 6:
			var seen := {}
			for m in 32:
				var mask = level.tables[i][m]
				if not mask or seen.has(mask):
					continue
				seen[mask] = true
				var moves := [-1,-1,-1,-1,-1,-1]
				moves[i] = m
				var advice = Hints.new().suggest(level,moves)
				if advice.has("plan"):
					assert(advice.plan[i]==m and Board.occupied(level,advice.plan)==Board.FULL)
					viable += 1
				else:
					assert(advice.get("remove",-1)==i)
					blocked += 1
		var prefix := [-1,-1,-1,-1,-1,-1]
		assert(Hints.new().suggest(level,prefix,0).is_empty())
		for i in 6:
			var hint = Hints.new().suggest(level,prefix)
			assert(hint.has("plan") and Board.occupied(level,hint.plan)==Board.FULL)
			prefix[i] = level.solution[i]
	assert(viable==10444 and blocked==5258)
	print("PASS ",viable," viable openings, ",blocked," dead ends, 1440 prefixes, 240 timeouts")
	quit()
