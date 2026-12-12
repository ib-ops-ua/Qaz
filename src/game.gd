## Portrait Godot client. Mouse emulation provides one primary touch.
## A tray pick changes only presentation until Board validates the drop.
extends Node2D

const Layout = preload("res://src/layout.gd")
const Board = preload("res://src/board.gd")
const Generator = preload("res://src/generator.gd")
const Saves = preload("res://src/saves.gd")
const COPY = preload("res://strings.json")
const INK = Color("243650")
const COLORS = ["ff9966","8cbbff","ffd25e","5fd4b9","ff8c9c","bca2ff"]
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
	scale = Vector2.ONE*view.scale
	position = view.offset
	dragging = false
	queue_redraw()

func _ready():
	get_viewport().size_changed.connect(resize_board)
	resize_board()
	Engine.max_fps = 30 if OS.get_processor_count()<=4 else 60
	add_child(sound)
	var saved = store_game.read()
	if saved.is_empty():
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
	if not store_game.write(level.stage,language,moves):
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
	history.append(moves)
	moves = candidate
	selected = -1
	turned = false
	suggestion = -1
	pop = 0.22
	chime()
	persist()

## Hints never overwrite an alternative solution or spend a resource.
func hint():
	for i in 6:
		if moves[i] >= 0 and moves[i] != level.solution[i]:
			message = "blocked"
			return
	for i in 6:
		if moves[i] == -1:
			selected = i
			suggestion = level.solution[i]
			turned = suggestion >= 16
			return

func cell_at(pos: Vector2) -> int:
	if not Rect2(ORIGIN,Vector2(320,320)).has_point(pos):
		return -1
	var local := pos-ORIGIN
	return int(local.x/CELL)+4*int(local.y/CELL)

func _input(event):
	if event is InputEventMouseMotion and dragging:
		pointer = to_local(event.position)
		queue_redraw()
	if not event is InputEventMouseButton or event.button_index != MOUSE_BUTTON_LEFT:
		return
	var raw := to_local(event.position)
	if not Rect2(Vector2.ZERO,Vector2(800,500) if wide else Vector2(400,1040 if fold==2 else 760)).has_point(raw):
		dragging = false
		queue_redraw()
		return
	var pos := Layout.logical(raw,wide,page>=0,fold)
	var cell := cell_at(pos)
	if not event.pressed:
		if dragging and cell>=0 and selected>=0:
			move_item(selected,cell+16*int(turned))
		dragging = false
		queue_redraw()
		return
	message = ""
	suggestion = -1
	queue_redraw()
	if page<0 and pos.y<65 and pos.x>=105 and pos.x<=320:
		fold = (fold+1)%3
		resize_board()
	elif page>=0:
		if pos.y<85:
			page = -1
		elif pos.y>=680:
			page = (page+(4 if pos.x<200 else 1))%5
		elif pos.y>=90 and pos.y<664:
			language = page*14+int((pos.y-90)/82)*2+int(pos.x>=200)
			page = -1
			persist()
	elif pos.y<65 and pos.x>330:
		page = language/14
	elif won():
		if pos.y>=675:
			begin(level.stage+1)
			persist()
	elif cell>=0:
		for i in 6:
			if moves[i]>=0 and (level.tables[i][moves[i]] & (1<<cell)):
				move_item(i,-1)
				return
		if selected>=0:
			move_item(selected,cell+16*int(turned))
	elif pos.y>=485 and pos.y<665 and pos.x>=20 and pos.x<380:
		var i := int((pos.x-20)/120)+3*int((pos.y-485)/90)
		if moves[i]<0:
			turned = not turned if selected==i else false
			selected = i
			pointer = raw
			dragging = true
	elif pos.y>=675:
		if pos.x<140 and selected>=0:
			turned = not turned
		elif pos.x>=140 and pos.x<260 and history:
			moves = history.pop_back()
			selected = -1
			persist()
		elif pos.x>=260:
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
	var factor := minf(1.0,limit/maxf(width,1))
	draw_set_transform(Vector2(x,y),0,Vector2(factor,1))
	draw_string(font,Vector2(-width/2,0),value,HORIZONTAL_ALIGNMENT_LEFT,-1,size,color)
	draw_set_transform(Vector2.ZERO)

func anchor_pos(cell: int) -> Vector2:
	return ORIGIN+Vector2(cell%4,(cell%16)/4)*CELL

func piece(i: int, pos: Vector2, turn: bool, scale_px: float):
	var item = level.items[i]
	var size := Vector2(item[int(turn)],item[1-int(turn)])*scale_px
	var rect := Rect2(pos-size/2,size).grow(-2)
	var color := Color(COLORS[i])
	box(rect,color.darkened(0.3))
	rect.size.y -= 4
	box(rect,color)
	var center := rect.get_center()
	var radius := minf(22,scale_px*0.38)
	draw_circle(center,radius,Color("fff5dc"))
	var design: int = item[3]
	var stamp := Color(["e34c41","ff961f","d95683","8ec246","8b63cf"][design%5])
	if level.theme==0:
		if design<5:
			for side in [-1,1]:
				draw_circle(center+Vector2(side*0.2,0.1)*radius,radius*0.47,stamp)
			draw_line(center+Vector2.UP*radius*0.28,center+Vector2(0.4,-0.7)*radius,Color("398854"),3)
		elif design<10:
			draw_circle(center,radius*0.76,stamp)
			for n in 8:
				draw_line(center,center+Vector2.RIGHT.rotated(n*TAU/8)*radius*0.7,Color.WHITE,1)
		else:
			for offset in [Vector2(-0.3,0),Vector2(0.3,0),Vector2(0,-0.35),Vector2(0,0.35)]:
				draw_circle(center+offset*radius,radius*0.3,stamp)
	else:
		# Geometric workshop stamps vary by sides and inset.
		var points := PackedVector2Array()
		var sides := 3+design%5
		for n in sides:
			points.append(center+Vector2.UP.rotated(n*TAU/sides)*radius*0.78)
		draw_colored_polygon(points,stamp)
		draw_circle(center,radius*(0.12+0.15*(design/5)),INK)
	if item[2]>=0:
		var tag := rect.position+Vector2(5,5)
		draw_circle(tag,9,INK)
		label(["▲","■"][item[2]],tag.x,tag.y+4,11,Color.WHITE)

func _draw():
	var t = COPY.data[language]
	draw_rect(Rect2(Vector2.ZERO,Vector2(800,500) if wide else Vector2(400,1040 if fold==2 else 760)),Color("b7e2d7") if level.theme==0 else Color("c1d7eb"))
	if page>=0:
		label(t.name,200 if wide else 180,55,24,INK,280)
		label("×",754 if wide else 360,55,32)
		for i in 14:
			var n := page*14+i
			var entry = COPY.data[n]
			var x := 100+200*(i%4) if wide else 105+190*(i%2)
			var y := 126+82*(i/4) if wide else 130+82*(i/2)
			if fold==2 and i>=8:
				y += 160
			box(Rect2(x-90,y-36,180,72),Color("ffce60") if n==language else Color.WHITE)
			label(entry.name,x,y-3,17,INK,166)
			label(entry.id,x,y+20,13)
		label("‹",70,465 if wide else (880 if fold==2 else 720),35)
		label("›",730 if wide else 330,465 if wide else (880 if fold==2 else 720),35)
		label(str(page+1)+" / 5",600 if wide else 200,462 if wide else (877 if fold==2 else 717),20)
		return
	label(t.title[level.theme],199,43,26,158)
	box(Rect2(288,21,29,23),INK,4)
	box(Rect2(291,24,23,17),Color.WHITE,2)
	if fold==1:
		draw_line(Vector2(302,23),Vector2(302,42),INK,2)
	elif fold==2:
		draw_line(Vector2(290,32),Vector2(315,32),INK,2)
	label(t.level+" "+str(level.stage),55,39,15,INK,100)
	label(t.lang,361,39,16)
	label(t.win if won() else (t.pack if level.stage<3 else t.sort),200,80,16)
	box(Rect2(19,94,362,362),Color("9b5b35"),26)
	box(Rect2(19,90,362,362),Color("ffce84"),26)
	box(Rect2(25,99,350,350),Color("684338"),23)
	for c in 16:
		var p := anchor_pos(c)
		var color := Color("ffe3ab") if c<8 or level.stage<3 else Color("b8e5eb")
		if suggestion>=0 and level.tables[selected][suggestion] & (1<<c):
			color = Color("9beb89")
		box(Rect2(p,Vector2(80,80)).grow(-2),color)
		if level.stage>=3:
			label("▲" if c<8 else "■",p.x+40,p.y+46,17)
	for i in 6:
		var p := Vector2(80+120*(i%3),530+90*(i/3))
		if wide:
			p += Vector2(400,-380)
		elif fold==2:
			p.y += 160
		box(Rect2(p-Vector2(56,41),Vector2(112,82)),INK if i==selected else Color("efdfc5"))
		var item = level.items[i]
		if moves[i]<0:
			piece(i,p,i==selected and turned,minf(32,74.0/max(item[0],item[1])))
		else:
			var turn: int = moves[i]/16
			piece(i,anchor_pos(moves[i])+Vector2(item[turn],item[1-turn])*40,turn==1,80)
	label(t[message] if message else t.remove,600 if wide else 200,75 if wide else 475,14)
	for i in (1 if won() else 3):
		var x := 200 if won() else 80+i*120
		if wide:
			x += 400
		box(Rect2(x-56,300 if wide else (840 if fold==2 else 680),112,56),INK)
		label(t.next if won() else [t.rotate,t.undo,t.hint][i],x,334 if wide else (874 if fold==2 else 714),16,Color.WHITE,102)
	if pop>0:
		draw_arc(Vector2(200,474),12+(0.22-pop)*120,0,TAU,32,Color(1,1,1,pop*3),3)
	if dragging and selected>=0:
		piece(selected,pointer,turned,36)
