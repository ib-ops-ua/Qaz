## Reproduce observed behavior in 0.1.1 without touching production saves.
## These are observations, not assertions that the behavior is desirable.
extends SceneTree
const Game = preload("res://src/game.gd")

func _init():
	call_deferred("run")

func tap(g, point, end=null):
	for down in [true,false]:
		var e := InputEventMouseButton.new()
		e.button_index = MOUSE_BUTTON_LEFT
		e.pressed = down
		e.position = g.to_global(point if down or end==null else end)
		g._input(e)

func run():
	var g = Game.new()
	g.store_game.prefix = "user://audit-only-"
	root.add_child(g)
	g.begin(1)
	g.language = 0
	tap(g,Vector2(200,40))
	print("title_fold=",g.fold)
	g.fold = 0
	g.resize_board()
	tap(g,Vector2(80,530),Vector2(80,154))
	print("placed=",g.moves)
	tap(g,Vector2(80,154),Vector2(80,480))
	print("swipe_off=",g.moves)
	tap(g,Vector2(80,530),Vector2(240,154))
	tap(g,Vector2(320,710))
	print("alternative_hint=",g.message)
	for i in range(1,6):
		g.move_item(i,[2,0,4,6,8,14][i])
	print("alternative_wins=",g.won())
	tap(g,Vector2(4,748))
	print("corner_stage=",g.level.stage)
	g.begin(1)
	tap(g,Vector2(80,530))
	tap(g,Vector2(80,154))
	tap(g,Vector2(80,154))
	print("double_tap=",g.moves)
	tap(g,Vector2(80,530),Vector2(340,154))
	print("invalid_drop=",g.message," selected=",g.selected)
	g.sound.stop()
	g.queue_free()
	await create_timer(0.3).timeout
	quit()
