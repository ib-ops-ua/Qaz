## Exercise the actual Node2D input adapter without a display or user save.
extends SceneTree

const Game = preload("res://src/game.gd")

func _init():
	call_deferred("run")

func click(game, point: Vector2, release: Vector2):
	for pressed in [true,false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = point if pressed else release
		event.pressed = pressed
		game._input(event)

func run():
	var game = Game.new()
	game.store_game.prefix = "user://ui-check-"
	root.add_child(game)
	game.begin(1)
	game.language = 0
	for n in 70:
		click(game,Vector2(360,35),Vector2(360,35))
		if n>0 and n%14==0:
			click(game,Vector2(330,710),Vector2(330,710))
		var slot := Vector2(105+190*(n%2),130+82*((n%14)/2))
		click(game,slot,slot)
		assert(game.language==n and game.store_game.read().language==n)
	print("PASS native 70 locale choices and reloads")
	for stage in range(1,241):
		assert(game.level.stage==stage)
		for i in 6:
			var p := Vector2(80+120*(i%3),530+90*(i/3))
			var move = game.level.solution[i]
			var target = game.anchor_pos(move)+Vector2(40,40)
			if move>=16:
				click(game,p,p)
			click(game,p,target)
			assert(game.moves[i]==move)
		assert(game.won())
		if stage%20==0:
			await process_frame
		click(game,Vector2(200,710),Vector2(200,710))
	assert(game.store_game.read().level.stage==241)
	print("PASS native 240 stages with drag, turn, win, advance and reload")
	game.sound.stop()
	game.queue_free()
	await create_timer(0.25).timeout
	quit()
