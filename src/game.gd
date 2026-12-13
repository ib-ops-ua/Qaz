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
var page := -1
var selected := -1
var turned := false
var dragging := false
var pointer := Vector2.ZERO
var message := ""
var suggestion := -1
var sound := AudioStreamPlayer.new()
var pop := 0.0

## Redraw only during the short landing pulse, never while the board is idle.
func _process(delta):
	if pop>0:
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
	draw_texture_rect_region(miniatures,Rect2(center-size/2,size),Rect2(id%6*160,id/6*160,160,160))

func panel(source: Rect2, target: Rect2):
	source.position.x += 400*level.theme
	draw_texture_rect_region(skin,target,Rect2(source.position*1.5,source.size*1.5))

func button(rect: Rect2, gold := false):
	box(Rect2(rect.position+Vector2(0,5),rect.size),Color("a8532b" if gold else "112943"),16)
	box(rect,Color("ffce60") if gold else INK,16)
	box(rect.grow(-2),Color("ffdc7a" if gold else "216077"),14)
	box(Rect2(rect.position+Vector2(9,3),Vector2(rect.size.x-18,2)),Color("ffffff60"),1)

func _ready():
	miniatures = atlas("res://art/miniatures.webp")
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
		language = saved.language
	queue_redraw()

## Stage number doubles as seed. Never carry undo history across levels.
func begin(stage: int):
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
	if not store_game.write(level,language,moves):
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

func close_box() -> Rect2:
	return Rect2(730 if wide else 336,12,48,48)

## Hit-testing and rendering share geometry, including both hinge layouts.
func target(pos: Vector2) -> String:
	if page>=0:
		if close_box().has_point(pos):
			return "close"
		for right in [false,true]:
			if nav_box(right).has_point(pos):
				return "next" if right else "prev"
		for i in 14:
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

func _notification(what):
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
		suggestion = -1
		move_item(selected,cell+16*int(turned))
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
		page = (page+(1 if key=="next" else 4))%5
	elif key.begins_with("lang"):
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
			move_item(selected,cell+16*int(turned))
	elif key=="rotate" and selected>=0:
		suggestion = -1
		message = ""
		turned = not turned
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

func piece(i: int, pos: Vector2, turn: bool, scale_px: float, on_board := false):
	var item = level.items[i]
	var size := Vector2(item[int(turn)],item[1-int(turn)])*scale_px
	var rect := Rect2(pos-size/2,size).grow(-2)
	var color := Color(COLORS[i])
	box(Rect2(rect.position+Vector2(0,2),rect.size),color.darkened(0.36))
	box(rect,color)
	box(rect.grow(-1).grow_side(SIDE_BOTTOM,-3),Color("ffffff4a"))
	for k in range(1,item[int(turn)]):
		var x := rect.position.x+k*scale_px-2
		draw_line(Vector2(x,rect.position.y+3),Vector2(x,rect.end.y-3),Color("70402f44"),1.5)
	for k in range(1,item[1-int(turn)]):
		var y := rect.position.y+k*scale_px-2
		draw_line(Vector2(rect.position.x+3,y),Vector2(rect.end.x-3,y),Color("70402f44"),1.5)
	var d := minf(minf(rect.size.x,rect.size.y)+6,scale_px*1.48)
	box(Rect2(pos+Vector2(-0.35,0.21)*d,Vector2(0.7,0.2)*d),Color("51224133"))
	stamp(item[3]+15*level.theme,pos-Vector2(0,2),d)
	if item[2]>=0:
		var tag := rect.position+Vector2(14,14) if on_board else pos+Vector2(-39,-15 if compact else -22)
		draw_circle(tag,14,INK)
		label(["▲","■"][item[2]],tag.x,tag.y+6,16,Color.WHITE)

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
	label(t.name,200 if wide else 180,46,23,INK,280)
	box(close_box(),INK)
	label("×",close_box().get_center().x,46,29,Color.WHITE)
	for i in 14:
		var n := page*14+i
		var entry = COPY.data[n]
		var rect := menu_box(i)
		var p := rect.get_center()
		box(rect,Color("ffce60") if n==language else Color.WHITE)
		label(entry.name,p.x,p.y-3,17,INK,166)
		label(entry.id,p.x,p.y+18,14)
	for right in [false,true]:
		var nav := nav_box(right)
		box(nav,INK)
		label("›" if right else "‹",nav.get_center().x,nav.get_center().y+10,32,Color.WHITE)
	label(str(page+1)+" / 5",600 if wide else 200,nav_box(true).get_center().y+7,20)

func _draw():
	var t = COPY.data[language]
	var height := 1040 if fold==2 else (560 if compact else 760)
	var bounds := Rect2(Vector2.ZERO,Vector2(800,500) if wide else Vector2(400,height))
	panel(Rect2(0,0,400,460),bounds)
	if page>=0:
		draw_menu(t)
		return
	for x in [5,395]:
		stamp(21 if level.theme else 30,Vector2(x,174),50)
		stamp(22 if level.theme else 31,Vector2(x,216),44)
		stamp(20 if level.theme else 30,Vector2(x,417),40)
	box(Rect2(8,5,262,52),Color("fffdf2be"),22)
	label(t.title[level.theme],139,49,24,INK,247)
	box(FOLD_BUTTON,Color.WHITE)
	box(Rect2(288,21,29,23),INK,4)
	box(Rect2(291,24,23,17),Color.WHITE,2)
	if fold==1:
		draw_line(Vector2(302,23),Vector2(302,42),INK,2)
	elif fold==2:
		draw_line(Vector2(290,32),Vector2(315,32),INK,2)
	label(t.level+" "+str(level.stage),139,23,15,INK,235)
	button(LANGUAGE_BUTTON)
	label(t.lang,362,39,17,Color.WHITE,55)
	var prompt = t.win if won() else (t.pack if level.stage<3 else t.sort)
	instruction(t[message] if message else prompt,Color("922b1c") if message else INK)
	var side := cell_size()
	var board := Rect2(origin(),Vector2.ONE*side*4)
	# The inner grid in the baked case starts at (40,35) in a 400-unit square.
	# Compress only the lid so two-line instructions clear the latches.
	var left := board.position.x-side/2.0
	panel(Rect2(0,460,400,35),Rect2(left,board.position.y-16,side*5,16))
	panel(Rect2(0,495,400,365),Rect2(left,board.position.y,side*5,365*side/80.0))
	var hover := cell_at(pointer) if dragging else -1
	var mask := 0
	var valid := true
	if hover>=0:
		mask = level.tables[selected][hover+16*int(turned)]
		valid = mask!=0 and not (mask & Board.occupied(level,moves))
		if not valid:
			mask = 1<<hover
	elif suggestion>=0:
		mask = level.tables[selected][suggestion]
	for c in 16:
		var p := anchor_pos(c)
		var tile := 0 if c<8 or level.stage<3 else 1
		if mask & (1<<c):
			tile = 2 if valid else 3
		panel(Rect2(tile*100,860,100,100),Rect2(p,Vector2.ONE*side).grow(-1.5))
		if level.stage<3:
			draw_circle(p+Vector2.ONE*side/2,3,Color("52344a35"))
		if level.stage>=3:
			label("▲" if c<8 else "■",p.x+side/2,p.y+side/2+7,21)
	for i in 6:
		var tray := tray_box(i)
		var p := tray.get_center()
		box(Rect2(tray.position+Vector2(0,4),tray.size),Color("15426466"),17)
		box(tray,INK if i==selected else Color("fffaf0" if moves[i]<0 else "ffffff77"),17)
		if i==selected:
			box(tray.grow(-3),Color("fff49f"),15)
		var item = level.items[i]
		if moves[i]<0:
			var rotation := int(i==selected and turned)
			var unit := minf(54,minf(103.0/item[rotation],(tray.size.y-7)/item[1-rotation]))
			piece(i,p,rotation==1,unit)
		else:
			stamp(33,p,43)
			var turn: int = moves[i]/16
			var anchor := anchor_pos(moves[i])
			piece(i,anchor+Vector2(item[turn],item[1-turn])*side/2,turn==1,side,true)
			if conflict==i:
				label("×",anchor.x+side-15,anchor.y+24,25,Color("921a14"))
	if wide:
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
	if pop>0:
		draw_arc(board.get_center(),12+(0.22-pop)*120,0,TAU,32,Color(1,1,1,pop*3),3)
	if dragging and selected>=0:
		piece(selected,pointer-Vector2(0,42),turned,36)
