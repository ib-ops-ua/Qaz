## Portrait Godot client. Mouse emulation provides one primary touch.
## A tray pick changes only presentation until Board validates the drop.
extends Node2D

const Hints = preload("res://src/hints.gd")
const Language = preload("res://src/language.gd")
const Layout = preload("res://src/layout.gd")
const Board = preload("res://src/board.gd")
const Generator = preload("res://src/generator.gd")
const Saves = preload("res://src/saves.gd")
const COPY = preload("res://strings.json")
const INK = Color("183e46")
const COLORS = ["ffa566","8bd1f4","abb0fa","f8cc54","76d8af","fe918b"]
const ORIGIN = Vector2(40,114)
const CELL = 80
var store_game = Saves.new()
var level: Dictionary
var moves := []
var history := []
var language := 0
var follow_device := true
var page := -1
var selected := -1
var turned := false
var dragging := false
var pointer := Vector2.ZERO
var message := ""
var suggestion := -1
var sound := AudioStreamPlayer.new()
var pop := 0.0
var spin := 0.0
var closing := 0.0
var objects: Array[Texture2D] = []
var suitcase: Texture2D
var cards: Texture2D

## Redraw only during the short landing pulse, never while the board is idle.
func _process(delta):
	if pop>0 or spin>0 or closing>0:
		spin = maxf(0,spin-delta)
		closing = maxf(0,closing-delta)
		pop = maxf(0,pop-delta)
		queue_redraw()

var wide := false
var fold := 0

## Use unscaled viewport pixels for safe insets and invert the same transform
## for input. Rotation discards the in-flight drag, never the saved board.
func resize_board():
	var area := get_viewport_rect()
	if OS.has_feature("android"):
		var safe := Rect2(DisplayServer.get_display_safe_area()).intersection(area)
		if safe.has_area():
			area = safe
	if not area.has_area():
		return
	var view := Layout.fit(area,fold)
	wide = view.wide
	compact = view.compact
	scale = Vector2.ONE*view.scale
	position = view.offset
	cancel_press()

# Clean CLI checkouts have raw images. Exported projects use the imported textures.
var miniatures: Texture2D
var skin: Texture2D

func atlas(path: String) -> Texture2D:
	if OS.has_feature("editor") and FileAccess.file_exists(path):
		return ImageTexture.create_from_image(Image.load_from_file(path))
	return load(path)

func stamp(id: int, center: Vector2, diameter: float):
	var size := Vector2.ONE*diameter
	draw_texture_rect_region(miniatures,Rect2(center-size/2,size),Rect2((id-32)*160,0,160,160))

func panel(source: Rect2, target: Rect2):
	source.position.x += 400*level.theme
	draw_texture_rect_region(skin,target,Rect2(source.position*1.5,source.size*1.5))

func button(rect: Rect2, gold := false):
	box(Rect2(rect.position+Vector2(0,5),rect.size),Color("a8532b" if gold else "064f4c"),16)
	box(rect,Color("ffce60") if gold else INK,16)
	box(rect.grow(-2),Color("ffdc7a" if gold else "008377"),14)
	box(Rect2(rect.position+Vector2(9,3),Vector2(rect.size.x-18,2)),Color("ffffff60"),1)

func _ready():
	objects = [atlas("res://art/picnic.webp"),atlas("res://art/bench.webp")]
	cards = atlas("res://art/cards.webp")
	suitcase = atlas("res://art/case.webp")
	miniatures = atlas("res://art/icons.webp")
	skin = atlas("res://art/skin.webp")
	get_viewport().size_changed.connect(resize_board)
	resize_board()
	Engine.max_fps = 30 if OS.get_processor_count()<=4 else 60
	add_child(sound)
	var saved = store_game.read()
	if saved.is_empty():
		language = Language.choose(OS.get_locale(),COPY.data)
		begin(1)
	else:
		level = saved.level
		moves = saved.moves
		follow_device = saved.language == -1
		language = Language.choose(OS.get_locale(),COPY.data) if follow_device else saved.language
	queue_redraw()

## Stage number doubles as seed. Never carry undo history across levels.
func begin(stage: int):
	spin = 0
	closing = 0
	pop = 0
	level = Generator.make(stage)
	moves = [-1,-1,-1,-1,-1,-1]
	history.clear()
	conflict = -1
	recent = -1
	selected = -1
	suggestion = -1
	turned = false
	message = ""

func won() -> bool:
	return Board.occupied(level,moves) == Board.FULL

## Rebuild a short, decaying chime locally. No audio files or network calls.
func chime():
	var stream := AudioStreamWAV.new()
	stream.mix_rate = 22050
	stream.format = AudioStreamWAV.FORMAT_8_BITS
	var samples := PackedByteArray()
	for i in 3000:
		samples.append(int(sin(i*(0.28 if won() else 0.18))*55*(1.0-i/3000.0)) & 255)
	stream.data = samples
	sound.stream = stream
	sound.play()

func persist():
	if not store_game.write(level,-1 if follow_device else language,moves):
		message = "error"
	queue_redraw()

## Commit only valid placements. The full tray is reachable by removing items.
func move_item(index: int, move: int):
	var candidate = moves.duplicate()
	candidate[index] = move
	if Board.occupied(level,candidate)<0:
		message = "bad"
		queue_redraw()
		return
	message = ""
	conflict = -1
	recent = index if move>=0 else -1
	protected_until = Time.get_ticks_msec()+REPEAT_MS
	history.append(moves)
	moves = candidate
	selected = -1
	turned = false
	suggestion = -1
	pop = 0.22
	closing = 0.92 if won() else 0.0
	chime()
	persist()

## A guarded release commits only inside the same painted target. Preview
## selection is reversible until the drag actually lands in a board square.
var pressed_key := ""
var start_pos := Vector2.ZERO
var saved_pick := []
var recent := -1
var protected_until := 0
var conflict := -1
var compact := false
const FOLD_BUTTON := Rect2(280,10,46,46)
const LANGUAGE_BUTTON := Rect2(331,10,62,46)
const REPEAT_MS := 350

func hint():
	var advice := Hints.new().suggest(level,moves)
	selected = -1
	suggestion = -1
	conflict = -1
	if advice.has("remove"):
		conflict = advice.remove
		recent = -1
		message = "blocked"
	elif advice.has("plan"):
		selected = moves.find(-1)
		if selected>=0:
			suggestion = advice.plan[selected]
			turned = suggestion>=16

## Preview and release use the same move index. Only a live placement
## suggestion may snap. The crossed-out removal hint is never an anchor.
func destination(cell: int) -> int:
	if cell>=0 and selected>=0 and suggestion>=0 and suggestion/16==int(turned):
		if level.tables[selected][suggestion] & (1<<cell):
			return suggestion
	return cell+16*int(turned)

func origin() -> Vector2:
	return Vector2(92,115) if compact else ORIGIN

func cell_size() -> int:
	return 54 if compact else CELL

func cell_at(pos: Vector2) -> int:
	if not Rect2(origin(),Vector2.ONE*cell_size()*4).has_point(pos):
		return -1
	var local := (pos-origin())/cell_size()
	return int(local.x)+4*int(local.y)

## Keep puzzle anchors fixed while reversing toolbar and tray reading order.
func column(i: int) -> int:
	return 2-i%3 if COPY.data[language].rtl else i%3

func tray_box(i: int) -> Rect2:
	var center := Vector2(80+120*column(i),530+90*(i/3))
	if wide:
		center += Vector2(400,-380)
	elif fold==2:
		center.y += 160
	elif compact:
		center.y = 377+65*(i/3)
	var size := Vector2(112,60 if compact else 82)
	return Rect2(center-size/2,size)

func action_box(i: int) -> Rect2:
	var x := (200 if won() else 80+120*column(i))+(400 if wide else 0)
	var y := 300 if wide else (840 if fold==2 else (483 if compact else 680))
	var width := 352 if won() else 112
	return Rect2(x-width/2,y,width,56)

func menu_box(i: int) -> Rect2:
	var x := 100+200*(i%4) if wide else 105+190*(i%2)
	var y := 126+82*(i/4) if wide else 130+82*(i/2)
	if fold==2 and i>=8:
		y += 160
	if compact:
		y = 93+58*(i/2)
	var h := 52 if compact else 72
	return Rect2(x-90,y-h/2,180,h)

func nav_box(right: bool) -> Rect2:
	var x := (730 if wide else 330) if right else 70
	var y := 457 if wide else (870 if fold==2 else (512 if compact else 710))
	return Rect2(x-55,y-27,110,54)

func device_box() -> Rect2:
	return Rect2(420 if wide else 12,8,294,48)

func close_box() -> Rect2:
	return Rect2(730 if wide else 336,12,48,48)

## Hit-testing and rendering share geometry, including both hinge layouts.
func target(pos: Vector2) -> String:
	if page>=0:
		if device_box().has_point(pos):
			return "device"
		if close_box().has_point(pos):
			return "close"
		for right in [false,true]:
			if nav_box(right).has_point(pos):
				return "next" if right else "prev"
		for i in mini(14,COPY.data.size()-page*14):
			if menu_box(i).has_point(pos):
				return "lang"+str(i)
		return ""
	if FOLD_BUTTON.has_point(pos):
		return "fold"
	if LANGUAGE_BUTTON.has_point(pos):
		return "locale"
	if won():
		return "advance" if action_box(0).has_point(pos) else ""
	var c := cell_at(pos)
	if c>=0:
		return "cell"+str(c)
	for i in 6:
		if moves[i]<0 and tray_box(i).has_point(pos):
			return "tray"+str(i)
	for i in 3:
		if action_box(i).has_point(pos):
			return ["rotate","undo","hint"][i]
	return ""

func cancel_press():
	if dragging and saved_pick:
		selected = saved_pick[0]
		turned = saved_pick[1]
		suggestion = saved_pick[2]
		conflict = saved_pick[3]
		message = saved_pick[4]
	pressed_key = ""
	dragging = false
	saved_pick.clear()
	queue_redraw()

## Re-read on resume as settings may change while the game is backgrounded.
func sync_language(tag: String):
	if not follow_device:
		return
	var updated := Language.choose(tag,COPY.data)
	if language!=updated:
		cancel_press()
		language = updated
		if page>=0:
			page = language/14
		queue_redraw()

func _notification(what):
	if is_node_ready() and what in [NOTIFICATION_APPLICATION_FOCUS_IN,NOTIFICATION_APPLICATION_RESUMED]:
		sync_language(OS.get_locale())
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT or what==NOTIFICATION_WM_WINDOW_FOCUS_OUT:
		cancel_press()

func _input(event):
	if event is InputEventMouseMotion and pressed_key!="":
		pointer = to_local(event.position)
		if not dragging and pointer.distance_to(start_pos)>16:
			cancel_press()
		queue_redraw()
	if not event is InputEventMouseButton or event.button_index!=MOUSE_BUTTON_LEFT:
		return
	if event.canceled:
		cancel_press()
		return
	var pos := to_local(event.position)
	if event.pressed:
		cancel_press()
		pressed_key = target(pos)
		start_pos = pos
		if pressed_key.begins_with("tray"):
			saved_pick = [selected,turned,suggestion,conflict,message]
			var i := int(pressed_key.substr(4))
			if i!=selected:
				turned = false
				suggestion = -1
				message = ""
				conflict = -1
			selected = i
			pointer = pos
			dragging = true
		return
	if pressed_key=="":
		return
	var key := pressed_key
	var cell := cell_at(pos)
	if dragging and cell>=0:
		dragging = false
		cancel_press()
		message = ""
		move_item(selected,destination(cell))
		return
	if key!=target(pos) or start_pos.distance_to(pos)>16:
		cancel_press()
		return
	if dragging and selected==saved_pick[0]:
		selected = -1
		suggestion = -1
		message = ""
		turned = false
	dragging = false
	cancel_press()
	activate(key,cell)

## Rotation has its own button. Picking up a parcel twice never rotates it.
func activate(key: String, cell: int):
	if key=="fold":
		fold = (fold+1)%3
		resize_board()
	elif key=="close":
		page = -1
	elif key=="next" or key=="prev":
		var pages := ceili(COPY.data.size()/14.0)
		page = posmod(page+(1 if key=="next" else -1),pages)
	elif key=="device":
		follow_device = true
		sync_language(OS.get_locale())
		page = -1
		persist()
	elif key.begins_with("lang"):
		follow_device = false
		language = page*14+int(key.substr(4))
		page = -1
		persist()
	elif key=="locale":
		page = language/14
	elif key=="advance":
		begin(level.stage+1)
		persist()
	elif cell>=0:
		for i in 6:
			if moves[i]>=0 and (level.tables[i][moves[i]] & (1<<cell)):
				if recent==i and Time.get_ticks_msec()<protected_until:
					return
				if selected>=0:
					message = "bad"
					return
				move_item(i,-1)
				return
		if selected>=0:
			move_item(selected,destination(cell))
	elif key=="rotate" and selected>=0:
		suggestion = -1
		message = ""
		turned = not turned
		spin = 0.155
	elif key=="undo" and history:
		moves = history.pop_back()
		recent = -1
		selected = -1
		suggestion = -1
		conflict = -1
		message = ""
		persist()
	elif key=="hint":
		message = ""
		hint()

## Rounded layers keep the beveled tray distinct from inset board squares.
func box(rect: Rect2, color: Color, radius := 12):
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.set_corner_radius_all(radius)
	draw_style_box(style,rect)

func label(value: String, x: float, y: float, size: int, color := INK, limit := 374):
	var font := ThemeDB.fallback_font
	var width := font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x
	if width>limit and size>14:
		size = maxi(14,floori(size*limit/width))
		width = font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x
	var factor := minf(1.0,limit/maxf(width,1))
	draw_set_transform(Vector2(x,y),0,Vector2(factor,1))
	draw_string(font,Vector2(-width/2,0),value,HORIZONTAL_ALIGNMENT_LEFT,-1,size,color)
	draw_set_transform(Vector2.ZERO)

func anchor_pos(cell: int) -> Vector2:
	return origin()+Vector2(cell%4,(cell%16)/4)*cell_size()

## Dimensions of the saved piece determine orientation and occupied cells.
## The miniature diagram remains readable independently of sprite aspect.
func piece(i: int, pos: Vector2, turn: bool, scale_px: float, on_board := false):
	var item = level.items[i]
	var w: int = item[int(turn)]
	var h: int = item[1-int(turn)]
	var id: int = level.sprites[i]
	var tall := h>w
	var tray := scale_px==0
	var pick := tray and i==selected
	var d := scale_px*maxi(w,h)*0.97
	if on_board and recent==i:
		d *= 1.0+0.055*sin(PI*pop/0.22)
	if tray:
		d = (44 if compact else 60) if w==h else ((48 if compact else 66) if tall else 91)
		var step := 6 if compact else 7
		var center := pos+Vector2(29,7) if tall else pos+Vector2(0,20 if compact else 28)
		var start := center-Vector2(w,h)*step/2
		box(Rect2(start,Vector2(w,h)*step).grow(3),Color("fffbeaee"),5)
		for r in h:
			for c in w:
				box(Rect2(start+Vector2(c,r)*step,Vector2.ONE*(step-1)),INK,1)
		if level.stage>=3:
			var tag := pos+Vector2(-43,-16 if compact else -24)
			if item[2]<0:
				box(Rect2(tag-Vector2(12,10),Vector2(30,20)),INK,8)
				label("▲■",tag.x+3,tag.y+4,12,Color.WHITE)
			else:
				draw_circle(tag,12,INK)
				label(["▲","■"][item[2]],tag.x,tag.y+5,14,Color.WHITE)
			if not tall and w!=h:
				d = 77
		if tall:
			pos.x -= 6
		else:
			pos.y -= 6 if compact else 8
		if w>=3 and h==1:
			pos.x += 6
		if pick:
			pos.y -= 3
	var angle := PI/2 if tall else 0.0
	if pick:
		angle += (-1 if tall else 1)*PI/2*spin/0.155
	# Spread thin silhouettes across the tray without changing the board mask.
	var ratio := 1.0
	var band := 180
	if tray and mini(w,h)==1 and maxi(w,h)>=3:
		band = 54 if maxi(w,h)==4 else 88
		ratio = (2.7 if tall else 1.85) if band==54 else (1.45 if tall else 1.15)
	var src := Rect2(id%4*180,id/4*180+90-band/2,180,band)
	var extent := Vector2(d,d*ratio*band/180.0)
	var dest := Rect2(-extent/2,extent)
	draw_set_transform(pos+Vector2(0,5 if pick else 3),angle)
	draw_texture_rect_region(objects[level.theme],dest,src,Color("3b190f50"))
	draw_set_transform(pos,angle)
	draw_texture_rect_region(objects[level.theme],dest,src)
	draw_set_transform(Vector2.ZERO)

## Prefer a balanced line break over horizontal compression on narrow screens.
func instruction(value: String, color: Color):
	var font := ThemeDB.fallback_font
	var size := 18 if scale.x<0.75 else 16
	var words := value.split(" ")
	if words.size()<2 or font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x<=372:
		label(value,200,81,size,color)
		return
	var best := INF
	var lines := []
	for i in range(1,words.size()):
		var a := " ".join(words.slice(0,i))
		var b := " ".join(words.slice(i))
		var width := maxf(font.get_string_size(a,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x,
			font.get_string_size(b,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x)
		if width<best:
			best = width
			lines = [a,b]
	label(lines[0],200,72,size,color)
	label(lines[1],200,92,size,color)

func draw_menu(t: Dictionary):
	var auto_rect := device_box()
	box(auto_rect,Color("ffce60") if follow_device else INK)
	label(t.device+" · "+COPY.data[Language.choose(OS.get_locale(),COPY.data)].lang,auto_rect.get_center().x,38,17,INK if follow_device else Color.WHITE,278)
	box(close_box(),INK)
	label("×",close_box().get_center().x,46,29,Color.WHITE)
	for i in mini(14,COPY.data.size()-page*14):
		var n := page*14+i
		var entry = COPY.data[n]
		var rect := menu_box(i)
		var p := rect.get_center()
		box(rect,Color("ffce60") if n==language and not follow_device else Color.WHITE)
		label(entry.name,p.x,p.y-3,17,INK,166)
		label(entry.id,p.x,p.y+18,14)
	for right in [false,true]:
		var nav := nav_box(right)
		box(nav,INK)
		label("›" if right else "‹",nav.get_center().x,nav.get_center().y+10,32,Color.WHITE)
	label(str(page+1)+" / "+str(ceili(COPY.data.size()/14.0)),600 if wide else 200,nav_box(true).get_center().y+7,20)

func _draw():
	var t = COPY.data[language]
	var height := 1040 if fold==2 else (560 if compact else 760)
	var bounds := Rect2(Vector2.ZERO,Vector2(800,500) if wide else Vector2(400,height))
	panel(Rect2(0,0,400,460),bounds)
	if page>=0:
		draw_menu(t)
		return
	box(Rect2(7,60,386,38),Color("fffdf2aa"),18)
	box(Rect2(8,5,68,52),Color("fffdf2be"),18)
	label(str(6-moves.count(-1))+" / 6",42,38,17,INK,62)
	box(Rect2(82,5,188,52),Color("fffdf2be"),22)
	label(t.title[level.theme],176,49,24,INK,180)
	box(FOLD_BUTTON,Color.WHITE)
	box(Rect2(288,21,29,23),INK,4)
	box(Rect2(291,24,23,17),Color.WHITE,2)
	if fold==1:
		draw_line(Vector2(302,23),Vector2(302,42),INK,2)
	elif fold==2:
		draw_line(Vector2(290,32),Vector2(315,32),INK,2)
	label(t.level+" "+str(level.stage),176,23,15,INK,180)
	button(LANGUAGE_BUTTON)
	label(t.lang,362,39,17,Color.WHITE,55)
	var prompt = t.win if won() else (t.pack if level.stage<3 else t.sort)
	if not won() and level.stage>=3 and level.items.any(func(a): return a[2]==-1):
		prompt = t.mixed
	if suggestion>=0 and selected>=0:
		prompt = t.hint+"  ↓"
	instruction(t[message] if message else prompt,Color("922b1c") if message else INK)
	var side := cell_size()
	var board := Rect2(origin(),Vector2.ONE*side*4)
	# Squeeze the rim above the field, keeping the 16 input anchors unchanged.
	var left := board.position.x-side/2.0
	if level.theme:
		panel(Rect2(0,460,400,35),Rect2(left,board.position.y-16,side*5,16))
		panel(Rect2(0,495,400,365),Rect2(left,board.position.y,side*5,365*side/80.0))
		box(board,Color("e3eef7"),9)
	else:
		var x := board.position.x-side*0.4
		var width := side*4.8
		draw_texture_rect_region(suitcase,Rect2(x,board.position.y-17,width,17),Rect2(0,0,720,67))
		draw_texture_rect_region(suitcase,Rect2(x,board.position.y,width,side*4.5),Rect2(0,67,720,653))
	if level.stage>=3:
		box(Rect2(board.position+Vector2(0,side*2),Vector2(side*4,side*2)),Color("81d9e777"),8)
	for i in range(1,4):
		var start := board.position+Vector2(i*side,0)
		draw_dashed_line(start,start+Vector2(0,4*side),Color("75533273"),1.5,5)
		start = board.position+Vector2(0,i*side)
		draw_dashed_line(start,start+Vector2(4*side,0),Color("75533273"),1.5,5)
	var hover := cell_at(pointer) if dragging else -1
	var mask := 0
	var valid := true
	if hover>=0:
		mask = level.tables[selected][destination(hover)]
		valid = mask!=0 and not (mask & Board.occupied(level,moves))
		if not valid:
			mask = 1<<hover
	elif suggestion>=0:
		mask = level.tables[selected if selected>=0 else conflict][suggestion]
	var occupied := Board.occupied(level,moves)
	for c in 16:
		var p := anchor_pos(c)
		if mask & (1<<c):
			var slot := Rect2(p,Vector2.ONE*side).grow(-1)
			box(slot,Color("53efd9ad" if valid else "ff735eaa"),8)
			draw_rect(slot,Color("087967" if valid else "a52921"),false,2)
		if level.stage>=3 and not (occupied & (1<<c)):
			label("▲" if c<8 else "■",p.x+side/2,p.y+side/2+7,21)
	if level.stage==1 and not occupied and selected>=0 and not mask and not dragging and message=="":
		var first := origin()+Vector2.ONE*side/2
		draw_circle(first,14,Color("097763"))
		label("↖",first.x,first.y+6,18,Color.WHITE)
	for i in 6:
		var tray := tray_box(i)
		var p := tray.get_center()
		if i==selected:
			box(tray,Color("00776a"),20)
			box(tray.grow(-3),Color("ffffdb"),18)
		var item = level.items[i]
		if moves[i]<0:
			var rotation := int(i==selected and turned)
			piece(i,p,rotation==1,0)
		else:
			if not won():
				draw_circle(p,15,Color("fffced88"))
				label("✓",p.x,p.y+6,19,Color("186b5c"))
			var turn: int = moves[i]/16
			var anchor := anchor_pos(moves[i])
			piece(i,anchor+Vector2(item[turn],item[1-turn])*side/2,turn==1,side,true)
			if conflict==i:
				label("×",anchor.x+side-15,anchor.y+24,25,Color("921a14"))
	if won():
		var fraction := clampf((0.74-closing/0.92)*2.7,0,1)
		if fraction>0:
			var lid := board.grow(3)
			lid.size.y *= fraction
			box(lid,Color("265893" if level.theme else "c74a24"),17)
			if lid.size.y>16:
				box(lid.grow(-7),Color("457ac9" if level.theme else "ed7144"),14)
			if fraction>0.96:
				var mid := board.get_center()
				var frame := Rect2(mid-Vector2(1.8,1.4)*side,Vector2(3.6,1.8)*side)
				box(frame.grow(5),Color("fff9e8"),8)
				draw_texture_rect_region(cards,frame,Rect2(0,level.theme*280+2,560,276))
				var row := mid+Vector2(0,side)
				box(Rect2(row-Vector2(1.86,0.36)*side,Vector2(3.72,0.72)*side),Color("fff6dc"),12)
				for j in 6:
					var goal: int = [1,3,5,10,15,20][j]
					var id: int = [0,2,9,8,14,15][j]
					var point := row+Vector2((j-2.5)*side*0.61,0)
					if (level.stage-1)%20+1>=goal:
						var extent := Vector2.ONE*side*0.56
						draw_texture_rect_region(objects[level.theme],Rect2(point-extent/2,extent),Rect2(id%4*180,id/4*180,180,180))
					else:
						label(str(goal),point.x,point.y+5,14)
		var center := (tray_box(1).get_center()+tray_box(4).get_center())/2
		var step: int = (level.stage-1)%20+1
		box(Rect2(center-Vector2(160,39),Vector2(320,78)),Color("fffdf3ed"),24)
		label(t.level+"  "+str(level.stage),center.x,center.y-10,18,INK,277)
		box(Rect2(center+Vector2(-132,7),Vector2(202,12)),Color("c0dad1"),6)
		box(Rect2(center+Vector2(-132,7),Vector2(202*step/20.0,12)),Color("008377"),6)
		label(str(step)+" / 20",center.x+106,center.y+18,14)
	if wide and not won():
		label(t.remove,600,75,16)
		for i in 6:
			draw_circle(Vector2(540+i*24,405),6,INK if moves[i]>=0 else Color("ffffffaa"))
	for i in (1 if won() else 3):
		var rect := action_box(i)
		var p := rect.get_center()
		button(rect,i==2)
		if won():
			label(t.next,p.x,p.y+7,21,Color.WHITE,rect.size.x-8)
			continue
		var icons := scale.x<0.67
		var y := p.y if icons else p.y-11
		if i==2:
			stamp(32,Vector2(p.x,y),44 if icons else 30)
		else:
			label(["↻","↶"][i],p.x,y+(10 if icons else 7),30 if icons else 22,Color.WHITE)
		if not icons:
			label([t.rotate,t.undo,t.hint][i],p.x,p.y+19,17,INK if i==2 else Color.WHITE,rect.size.x-8)
	if dragging and selected>=0 and pointer.distance_to(start_pos)>8:
		piece(selected,pointer-Vector2(0,42),turned,36)
