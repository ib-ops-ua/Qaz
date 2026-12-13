## Exercise the actual Node2D input adapter without a display or user save.
extends SceneTree

const Game = preload("res://src/game.gd")

func _init():
	call_deferred("run")

func click(game, point: Vector2, release: Vector2):
	for pressed in [true,false]:
		var event := InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.position = game.to_global(point if pressed else release)
		event.pressed = pressed
		game._input(event)

func run():
	root.size = Vector2i(400,760)
	var game = Game.new()
	game.store_game.prefix = "user://ui-check-"
	root.add_child(game)
	assert(game.miniatures.get_size()==Vector2(320,160))
	assert(game.skin.get_size()==Vector2(1200,1440))
	assert(game.cards.get_size()==Vector2(560,560))
	for sheet in game.objects+[game.suitcase]:
		assert(sheet.get_size()==Vector2(720,720))
	game.begin(1)
	game.language = 0
	for size in [Vector2(240,320),Vector2(320,568),Vector2(360,800),Vector2(390,844),
			Vector2(430,932),Vector2(768,1024),Vector2(800,1280),Vector2(1440,3200),
			Vector2(1024,1024),Vector2(1768,2208)]:
		for rotation in 4:
			var rect := Rect2(Vector2(4,12),size if rotation%2==0 else Vector2(size.y,size.x))
			var view = Game.Layout.fit(rect)
			assert(view.offset.x>=3.99 and view.offset.y>=11.99)
			assert(view.scale>0)
	game.wide = true
	click(game,Vector2(480,150),Vector2(80,154))
	assert(game.moves[0]==0)
	game.wide = false
	game.protected_until = 0
	click(game,Vector2(80,154),Vector2(80,154))
	assert(game.moves[0]==-1)
	for mode in [1,2,0]:
		click(game,Vector2(302,35),Vector2(302,35))
		assert(game.fold==mode)
		if mode==2:
			click(game,Vector2(80,690),Vector2(80,154))
			assert(game.moves[0]==0)
			game.protected_until = 0
			click(game,Vector2(80,154),Vector2(80,154))
	print("PASS native 40 safe-area layouts and landscape drag")
	for n in 74:
		click(game,Vector2(360,35),Vector2(360,35))
		if n>0 and n%14==0:
			click(game,Vector2(330,710),Vector2(330,710))
		var slot := Vector2(105+190*(n%2),130+82*((n%14)/2))
		click(game,slot,slot)
		assert(game.language==n and game.store_game.read().language==n)
	print("PASS native 74 locale choices and reloads")
	for stage in range(1,241):
		assert(game.level.stage==stage)
		for i in 6:
			var p := Vector2(80+120*(i%3),530+90*(i/3))
			var move = game.level.solution[i]
			var target = game.anchor_pos(move)+Vector2(40,40)
			if move>=16:
				click(game,p,p)
				click(game,Vector2(80,710),Vector2(80,710))
			click(game,p,target)
			assert(game.moves[i]==move)
		assert(game.won())
		assert(game.closing>0)
		game._process(1.0)
		assert(game.closing==0)
		if stage%20==0:
			await process_frame
		click(game,Vector2(200,710),Vector2(200,710))
	assert(game.store_game.read().level.stage==241)
	print("PASS native 240 stages with drag, turn, win, advance and reload")
	game.sync_language("fr")
	assert(game.language==73 and not game.follow_device)
	for n in 240:
		var index := n%74
		game.activate("locale",-1)
		var center = game.device_box().get_center()
		click(game,center,center)
		assert(game.follow_device and game.store_game.read().language==-1)
		game.sync_language(Game.COPY.data[index].id)
		assert(game.language==index and game.level.stage==241)
		game.activate("locale",-1)
		game.activate("lang"+str(index%14),-1)
		game.sync_language("zz")
		assert(not game.follow_device and game.language==index)
	print("PASS native 240 auto/manual switches and OS locale changes")
	game.sound.stop()
	game.queue_free()
	await create_timer(0.25).timeout
	quit()
