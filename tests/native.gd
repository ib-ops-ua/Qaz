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
	if game.overlay=="tree":
		click(game,Vector2(359,190),Vector2(359,190))
	assert(game.overlay=="")
	var day = game.garden[0]
	var before = game.moves.duplicate()
	for pass_id in 240:
		game.garden[3] = 0
		var total = game.garden[2]
		click(game,Vector2(45,30),Vector2(45,30))
		assert(game.overlay=="tree")
		click(game,Vector2(313,516),Vector2(313,516))
		assert(game.overlay=="bolts")
		for num in range(1,7):
			var slot := Game.Daily.order(day).find(num)
			var bolt := Vector2(100+slot%3*100,310+slot/3*98)
			click(game,bolt,bolt)
			click(game,bolt,bolt)
		assert(game.garden[2]==total+15 and game.moves==before)
		click(game,Vector2(359,190),Vector2(359,190))
		assert(game.overlay=="")
	print("PASS 240 native bolt rounds with duplicate taps through the input adapter")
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
		click(game,Vector2(360,35),Vector2(360,35))
		var fold_key := Vector2(288,game.panel_top()+225)
		click(game,fold_key,fold_key)
		assert(game.fold==mode)
		if mode==2:
			click(game,Vector2(80,690),Vector2(80,154))
			assert(game.moves[0]==0)
			game.protected_until = 0
			click(game,Vector2(80,154),Vector2(80,154))
	print("PASS native 40 safe-area layouts and landscape drag")
	for n in 74:
		click(game,Vector2(360,35),Vector2(360,35))
		click(game,Vector2(200,275),Vector2(200,275))
		if n>0 and n%14==0:
			click(game,Vector2(330,710),Vector2(330,710))
		var slot := Vector2(105+190*(n%2),130+82*((n%14)/2))
		click(game,slot,slot)
		assert(game.language==n and game.store_game.read().language==n)
	print("PASS native 74 locale choices and reloads")
	for stage in range(1,481):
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
	assert(game.store_game.read().level.stage==481)
	print("PASS native 480 stages with drag, turn, win, advance and reload")
	game.sync_language("fr")
	assert(game.language==73 and not game.follow_device)
	for n in 240:
		var index := n%74
		game.activate("locale",-1)
		var center = game.device_box().get_center()
		click(game,center,center)
		assert(game.follow_device and game.store_game.read().language==-1)
		game.sync_language(Game.COPY.data[index].id)
		assert(game.language==index and game.level.stage==481)
		game.activate("locale",-1)
		game.activate("lang"+str(index%14),-1)
		game.sync_language("zz")
		assert(not game.follow_device and game.language==index)
	print("PASS native 240 auto/manual switches and OS locale changes")
	game.begin(1)
	game.wide = false
	game.compact = false
	for n in 240:
		var mode = 1+n%2
		assert(Game.Layout.fit(Rect2(0,0,915+n,412),mode).wide)
		assert(Game.Layout.fit(Rect2(0,0,740,884+n),mode).stacked)
		assert(Game.Layout.fit(Rect2(0,0,412,915+n),mode).flip)
		game.activate("tree",-1)
		click(game,Vector2(100,517),Vector2(100,517))
		click(game,Vector2(100,517),Vector2(100,517))
		assert(game.overlay=="" and game.selected==-1)
		game.activate("locale",-1)
		click(game,Vector2(360,40),Vector2(360,40))
		click(game,Vector2(360,40),Vector2(360,40))
		assert(game.overlay=="" and game.page==-1)
		var empty = game.moves.duplicate()
		game.move_item(0,game.level.solution[0])
		var restored = game.store_game.read()
		assert(restored.undo==empty and restored.moves==game.moves)
		assert(not game.store_game.valid_undo(game.level,game.moves,[99,-1,-1,-1,-1,-1]))
		game.activate("undo",-1)
		assert(game.moves==empty and game.store_game.read().undo.is_empty())
	game.move_item(0,game.level.solution[0])
	var fresh = Game.new()
	fresh.store_game.prefix = game.store_game.prefix
	root.add_child(fresh)
	assert(fresh.moves==game.moves and fresh.history.size()==1)
	fresh.activate("undo",-1)
	assert(fresh.moves[0]==-1)
	fresh.queue_free()
	print("PASS native 240 fold rotations, close guards, undo snapshots and node restart")
	game.sound.stop()
	game.queue_free()
	await create_timer(0.25).timeout
	quit()
