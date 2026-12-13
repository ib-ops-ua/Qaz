## Replay the 0.1.1 audit in an isolated profile. All actions use the real input mapper.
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
	root.size = Vector2i(400,760)
	var g = Game.new()
	g.store_game.prefix = "user://audit-only-"
	root.add_child(g)
	if g.overlay=="tree":
		tap(g,Vector2(359,190))
	g.begin(1)
	g.language = 0
	tap(g,Vector2(200,40))
	assert(g.fold==0)
	g.fold = 0
	g.resize_board()
	tap(g,Vector2(80,530),Vector2(80,154))
	assert(g.moves[0]==0)
	g.protected_until = 0
	tap(g,Vector2(80,154),Vector2(80,480))
	assert(g.moves[0]==0)
	tap(g,Vector2(80,154))
	assert(g.moves[0]==-1)
	tap(g,Vector2(80,530),Vector2(240,154))
	tap(g,Vector2(320,710))
	assert(g.message=="" and g.suggestion>=0)
	for i in range(1,6):
		g.move_item(i,[2,0,4,6,8,14][i])
	assert(g.won())
	tap(g,Vector2(4,748))
	assert(g.level.stage==1)
	g.begin(1)
	tap(g,Vector2(80,530))
	tap(g,Vector2(80,154))
	tap(g,Vector2(80,154))
	assert(g.moves[0]==0)
	g.begin(1)
	tap(g,Vector2(80,530),Vector2(340,154))
	assert(g.message=="bad" and g.selected==0)
	var expected := {"en_GB":"en-GB","uk_UA":"uk","zh_TW":"zh-Hant","hi_IN":"hi",
		"fr_CA":"fr","zh_CN":"zh-Hans","zz":"en-US","pt_BR":"pt-BR","pa_IN":"pa","gu_IN":"gu","sr_Latn_RS":"sr-Latn"}
	for code in expected:
		var idx = Game.Language.choose(code,Game.COPY.data)
		assert(Game.COPY.data[idx].id==expected[code])
	g.begin(1)
	g.language = Game.Language.choose("ar",Game.COPY.data)
	tap(g,Vector2(320,530),Vector2(80,154))
	assert(g.moves[0]==0)
	tap(g,Vector2(80,710))
	assert(g.suggestion>=0)
	g.language = 0
	for stage in range(1,241):
		g.begin(stage)
		var m = g.level.solution[0]
		var point = g.anchor_pos(m)+Vector2(40,40)
		tap(g,Vector2(80,530))
		if m>=16:
			tap(g,Vector2(80,710))
		tap(g,point)
		tap(g,point)
		assert(g.moves[0]==m)
		g.protected_until = 0
		tap(g,point,Vector2(10,470))
		tap(g,Vector2(200,750))
		assert(g.moves[0]==m)
		g.moves = g.level.solution.duplicate()
		tap(g,Vector2(4,750))
		assert(g.level.stage==stage)
	# Every square of a suggested footprint must commit the same placement,
	# including anchors on the lower shelf and hints that require rotation.
	for stage in range(1,241):
		for offset in [Vector2.ZERO,Vector2(8,8),Vector2(-8,-8),Vector2(-8,8),Vector2(8,-8)]:
			g.begin(stage)
			tap(g,g.action_box(2).get_center())
			var idx: int = g.selected
			var suggested: int = g.suggestion
			assert(idx>=0 and suggested>=0)
			var shape = g.level.items[idx]
			var turn := int(g.turned)
			var mid = g.anchor_pos(suggested)+Vector2(shape[turn],shape[1-turn])*g.cell_size()/2
			for c in 16:
				if g.level.tables[idx][suggested] & (1<<c):
					assert(g.destination(c)==suggested)
			tap(g,mid+offset)
			assert(g.moves[idx]==suggested)
		g.begin(stage)
		tap(g,g.action_box(2).get_center())
		var m: int = g.suggestion
		var idx: int = g.selected
		var cells: int = g.level.tables[idx][m]
		var last := 15
		while not cells & (1<<last):
			last -= 1
		tap(g,g.tray_box(idx).get_center(),g.anchor_pos(last)+Vector2(40,40))
		assert(g.moves[idx]==m)
	print("PASS native 240 centers, 960 offsets, all hinted cells and 240 tray drags")
	g.begin(1)
	g.compact = true
	tap(g,Vector2(80,377),Vector2(119,142))
	assert(g.moves[0]==0)
	print("PASS native accidental taps, swipes, margins x240, recovery, locale and compact input")
	g.sound.stop()
	g.queue_free()
	await create_timer(0.3).timeout
	quit()
