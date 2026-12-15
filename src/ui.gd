# ============================================================
# MODULE: Screens and game flow (native client)
# FILE: src/ui.gd
#
# PURPOSE:
# Home (the cafe under the hazel tree and its tasks), the level
# screen (goals, moves, tools), every pop-up window and the flow
# between them. Port of web/screens.js; texts and numbers come from
# data/meta.json so both clients stay in step.
# ============================================================
class_name Ui
extends RefCounted

var main
var screen := "home"
var pops: Array = []
var tool := -1
var lvl: Dictionary = {}
var bumps: Dictionary = {}
var goal_pos: Array = []
var toast_msg := ""
var toast_t := -9.0
var banner: Dictionary = {}
var skip_hint := false
var fade_t := -9.0
var coins_shown := 0.0
var stars_shown := 0
var pan: Dictionary = {}
var building: Dictionary = {}
var scene_fade: Dictionary = {}
var home_pointer := false
var cont := 0
var view: Dictionary = {}
var bubble_area: Dictionary = {}
var coin_pos := Vector2.ZERO
var star_pos := Vector2.ZERO
var tasks_btn := Vector2.ZERO
var top_inset := 0.0

var p: Paint
var b: BoardView


func T(key: String, params := {}) -> String:
	return main.T(key, params)


func _init(m) -> void:
	main = m
	p = m.paint
	b = m.board
	coins_shown = float(m.P.coins)
	stars_shown = int(m.P.stars)


func P() -> Dictionary:
	return main.P


func meta() -> Dictionary:
	return main.META


func ec() -> Dictionary:
	return main.META.economy


# ---------------------------------------------------------------- helpers
func goal_sprite(code) -> String:
	var g: Dictionary = meta().goals.get(str(int(code)), {})
	return g.get("sprite", "t_strawberry")


func goal_slot(g: int) -> Dictionary:
	if g < goal_pos.size():
		return goal_pos[g]
	return {"x": main.W / 2, "y": 40.0, "size": 30.0}


func bump_goal(g: int) -> void:
	bumps[g] = main.now


func toast(msg: String) -> void:
	toast_msg = msg
	toast_t = main.now


func can_hint() -> bool:
	return screen == "play" and pops.is_empty() and banner.is_empty() and tool < 0


func level_def(n: int) -> Dictionary:
	var levels: Array = main.LEVELS
	if n <= levels.size():
		return levels[n - 1]
	var base: Dictionary = levels[50 + (n - levels.size() - 1) % (levels.size() - 50)].duplicate(true)
	base.id = n
	base.moves = maxi(15, int(base.moves) - 2)
	base.erase("tutorial")
	base.erase("unlock")
	return base


func open(kind: String, data := {}) -> void:
	var d := data.duplicate()
	d.kind = kind
	d.t0 = main.now
	pops.append(d)


func close() -> void:
	pops.pop_back()


func close_all() -> void:
	pops.clear()


func unlocked(key: String) -> bool:
	return int(P().level) >= int(meta().unlocks[key].level)


func chapter() -> Dictionary:
	var chs: Array = meta().chapters
	return chs[mini(int(P().chapter), chs.size() - 1)]


func chapter_done() -> bool:
	return int(P().chapter) >= meta().chapters.size() - 1 and P().built.size() >= chapter().tasks.size()


func next_task_cost() -> int:
	var best := 99
	var ch := chapter()
	for k in ch.tasks.size():
		if not P().built.has(k):
			best = mini(best, int(ch.tasks[k].cost))
	return best


static func ease_back(t: float) -> float:
	var c := 1.7
	return 1.0 + (c + 1.0) * pow(t - 1.0, 3.0) + c * pow(t - 1.0, 2.0)


static func ease_elastic(t: float) -> float:
	if t <= 0.0 or t >= 1.0:
		return t
	return pow(2.0, -10.0 * t) * sin((t * 10.0 - 0.75) * TAU / 3.0) + 1.0


# ---------------------------------------------------------------- popup frame
func _card(w: float, h: float, title: String, closable: bool) -> Dictionary:
	var pp: Dictionary = pops[pops.size() - 1]
	var W: float = main.W
	var H: float = main.H
	w = minf(w, W - 24)
	h = minf(h, H - 30)
	var x := (W - w) / 2
	var y := (H - h) / 2 + 12
	var k := clampf((main.now - pp.t0) / 0.28, 0.0, 1.0)
	var s := maxf(0.01, ease_back(k))
	p.ci.draw_rect(Rect2(0, 0, W, H), Color(0.03, 0.12, 0.09, 0.62 * minf(1.0, k * 2.0)))
	var c := Vector2(W / 2, y + h / 2)
	p.push_xf(Transform2D(0.0, Vector2(s, s), 0.0, c * (1.0 - s)))
	p.wood(x, y, w, h, 26)
	p.paper(x + 8, y + 8, w - 16, h - 16, 20)
	if title != "":
		_ribbon(title, W / 2, y + 4, minf(w * 0.86, 330))
	return {"x": x, "y": y, "w": w, "h": h, "closable": closable}


func _card_end(c: Dictionary) -> void:
	if c.closable:
		p.spr("close", c.x + c.w - 10, c.y + 10, 48)
		p.zone("pop-close", c.x + c.w - 36, c.y - 16, 52, 52, close)
	p.reset_xf()


func _ribbon(label: String, cx: float, y: float, w: float) -> void:
	var h := 48.0
	for sgn in [-1.0, 1.0]:
		p.poly(PackedVector2Array([
			Vector2(cx + sgn * (w / 2 - 6), y - h / 2 + 8), Vector2(cx + sgn * (w / 2 + 22), y - h / 2 + 8),
			Vector2(cx + sgn * (w / 2 + 10), y + 10), Vector2(cx + sgn * (w / 2 + 22), y + h / 2 + 8),
			Vector2(cx + sgn * (w / 2 - 6), y + h / 2 + 8)]), Color("#0a5a4c"))
	p.rr(cx - w / 2, y - h / 2 + 3, w, h, 12, Color("#05403a"))
	p.rr_shaded(cx - w / 2, y - h / 2, w, h, 12, Color("#3cc4a0"), Color("#16927a"), Color("#0b6d5c"), Color("#fff0b8"), 2)
	if label != "":
		p.text(label, cx, y + 1, 26, Color("#fffdf0"), "center", 900, w - 24, Color("#064a40"), 4)


func _goal_row(goals: Array, cx: float, y: float, size: float) -> void:
	var n := goals.size()
	var gap := size * 1.55
	var x0 := cx - (n - 1) * gap / 2
	for k in n:
		var g: Dictionary = goals[k]
		var x := x0 + k * gap
		p.rr(x - size * 0.7, y - size * 0.62, size * 1.4, size * 1.24, size * 0.3, Color(0.63, 0.39, 0.16, 0.14))
		p.spr(goal_sprite(g.t), x, y - size * 0.08, size)
		if int(g.n) > 0:
			p.text(int(g.n), x + size * 0.42, y + size * 0.38, size * 0.48, Color("#fffdf0"), "center", 900, 0.0, Color("#5a2a08"), 4)
		else:
			p.spr("check", x + size * 0.38, y + size * 0.34, size * 0.6)


# ---------------------------------------------------------------- top bar
func _top_bar(y: float) -> void:
	var W: float = main.W
	var h := 36.0
	var gap := 8.0
	var lives: int = main.lives()
	var avail := W - 24 - 46
	var w := minf(150.0, (avail - gap * 2) / 3)
	var x := 12.0
	var life_label := str(lives) if lives >= int(ec().maxLives) else "%d  %s" % [lives, main.clock(main.next_life_in())]
	p.pill("pill-lives", x, y, w, h, "life", life_label, func(): open("lives"))
	x += w + gap
	coins_shown += (float(P().coins) - coins_shown) * minf(1.0, main.dt * 8.0)
	if absf(float(P().coins) - coins_shown) < 0.5:
		coins_shown = float(P().coins)
	p.pill("pill-coins", x, y, w, h, "coin", int(round(coins_shown)), func(): open("shop"), true)
	coin_pos = Vector2(x + h * 0.32, y + h / 2)
	x += w + gap
	p.pill("pill-stars", x, y, w, h, "star", stars_shown, open_tasks)
	star_pos = Vector2(x + h * 0.32, y + h / 2)
	p.round_button("gear", W - 12 - 21, y + h / 2, 42, "gear", func(): open("settings"), {"iconScale": 0.72})


# ================================================================ HOME
func _home_layout() -> Dictionary:
	var W: float = main.W
	var H: float = main.H
	var wide := W > H * 0.9 and W >= 600
	if wide:
		return {"wide": true, "sx": 0.0, "sy": 0.0, "sw": W, "sh": H, "pw": minf(400.0, W * 0.42), "ph": minf(330.0, H - 90)}
	var sh: float = round(H * clampf(0.6 - (H / W - 1.6) * 0.04, 0.5, 0.64))
	return {"wide": false, "sx": 0.0, "sy": 0.0, "sw": W, "sh": sh}


func _scene_view(L: Dictionary) -> Dictionary:
	var ch := chapter()
	var tex: Texture2D = p.scenes[ch.scene]
	var tw := float(tex.get_width())
	var th := float(tex.get_height())
	var s := maxf(L.sw / tw, L.sh / th)
	var vw := tw * s
	var vh := th * s
	if pan.is_empty() or pan.scene != ch.scene:
		pan = {"scene": ch.scene, "x": float(ch.get("focus", 0.5))}
	var max_off := maxf(0.0, vw - L.sw)
	return {"s": s, "vw": vw, "vh": vh, "ox": L.sx - max_off * pan.x, "oy": L.sy - maxf(0.0, vh - L.sh) * 0.55, "maxOff": max_off}


func _draw_scene(L: Dictionary) -> void:
	var v := _scene_view(L)
	var ch := chapter()
	var tex: Texture2D = p.scenes[ch.scene]
	p.ci.draw_texture_rect(tex, Rect2(v.ox, v.oy, v.vw, v.vh), false)
	if not scene_fade.is_empty():
		var k: float = (main.now - scene_fade.t0) / 1.2
		if k < 1.0:
			var old: Texture2D = p.scenes[scene_fade.from]
			var s2 := maxf(L.sw / old.get_width(), L.sh / old.get_height())
			var ow := old.get_width() * s2
			var oh := old.get_height() * s2
			p.ci.draw_texture_rect(old, Rect2(L.sx - maxf(0.0, ow - L.sw) * 0.5, L.sy - maxf(0.0, oh - L.sh) * 0.55, ow, oh), false, Color(1, 1, 1, 1.0 - Fx.ease_inout(k)))
		else:
			scene_fade = {}
	for ti in P().built:
		if int(ti) >= ch.tasks.size():
			continue
		var task: Dictionary = ch.tasks[int(ti)]
		var a := 1.0
		var sc := 1.0
		if not building.is_empty() and building.task == int(ti):
			var k: float = (main.now - building.t0) / 0.7
			if k < 0.0:
				continue
			sc = maxf(0.01, ease_back(clampf(k, 0.0, 1.0)))
			a = clampf(k * 3.0, 0.0, 1.0)
		for pr in task.props:
			var x: float = v.ox + float(pr[1]) * v.vw
			var y: float = v.oy + float(pr[2]) * v.vh
			var size: float = float(pr[3]) * v.vw * sc
			p.spr("fx_glow", x, y + size * 0.42, size * 0.9, 0.35 * a, 0.0, Color(0.23, 0.1, 0.02))
			p.spr(pr[0], x, y, size, a)
	view = v


func _home_draw() -> void:
	var W: float = main.W
	var H: float = main.H
	var L := _home_layout()
	p.ci.draw_rect(Rect2(0, 0, W, H), Color("#0d5a49"))
	_draw_scene(L)
	p.ci.draw_rect(Rect2(0, 0, W, 60 + top_inset), Color(0.16, 0.08, 0.02, 0.25))
	p.zone("scene-pan", L.sx, L.sy + 56, L.sw, L.sh - 56, Callable(), {"pan": true})
	var ch := chapter()
	var done: int = P().built.size()
	var total: int = ch.tasks.size()
	var px: float
	var py: float
	var pw: float
	var ph: float
	if L.wide:
		pw = L.pw
		ph = L.ph
		px = W - pw - 18
		py = H - ph - 18
	else:
		px = 8
		py = L.sh - 26
		pw = W - 16
		ph = H - py - 8
		p.gingham(0, L.sh - 8, W, H - L.sh + 8, 16)
	p.wood(px, py, pw, ph, 24)
	p.paper(px + 7, py + 7, pw - 14, ph - 14, 19)
	var cx := px + pw / 2
	var inner := pw - 40
	var u := minf(ph / 290.0, 1.25)
	var y := py + 30 * u
	p.text(T("chapter", {"n": int(P().chapter) + 1, "name": main.ch_text("name")}), cx, y, 22 * u, Color("#0b5a4c"), "center", 900, inner)
	y += 34 * u
	var story: String = main.ch_text("done" if chapter_done() else "story")
	var sl := p.wrap_lines(story, inner, 15.5 * u).size()
	p.para(story, cx, y + (sl - 1) * 9.5 * u, inner, 15.5 * u, Color("#6b3410"))
	y += (24 + sl * 19) * u
	var bw := inner * 0.82
	var bx := cx - bw / 2 + 14
	var bh := 20 * u
	p.rr(bx, y - bh / 2, bw, bh, bh / 2, Color("#e2c99a"), Color("#a2601f"), 1.5)
	if done > 0:
		p.rr(bx + 2, y - bh / 2 + 2, maxf(bh - 4, (bw - 4) * done / total), bh - 4, (bh - 4) / 2, Color("#6cc84a"))
	p.text("%d / %d" % [done, total], bx + bw / 2, y + 1, 13 * u, Color("#4a2208"), "center", 900)
	p.spr("t_basket", bx - 18, y, 36 * u)
	y += 34 * u
	var b_h := minf(64.0, 58 * u)
	var gap := 10.0
	var lw := (inner - gap) * 0.58
	var tw := inner - gap - lw
	var lx := cx - inner / 2
	var play_label: String = T("continue") if P().run != null else T("level", {"n": int(P().level)})
	p.button("play", play_label, lx, y, lw, b_h, open_start, "green", {"pulse": pops.is_empty(), "size": 26 * minf(1.0, u)})
	var can_build := not chapter_done() and next_task_cost() <= int(P().stars)
	p.button("tasks", T("tasks"), lx + lw + gap, y, tw, b_h, open_tasks, "teal", {"icon": "star", "pulse": can_build and pops.is_empty(), "size": 19 * minf(1.0, u)})
	if int(P().stars) > 0:
		p.badge(lx + lw + gap + tw - 6, y + 4, 13, int(P().stars), Color("#ff5a5a"))
	tasks_btn = Vector2(lx + lw + gap + tw / 2, y + b_h / 2)
	y += b_h + 18 * u
	var lives: int = main.lives()
	var note := T("cafeWaits")
	if not main.storage_ok:
		note = T("noStorage")
	elif lives < int(ec().maxLives):
		note = T("nextLife", {"t": main.clock(main.next_life_in())})
	if y < py + ph - 12:
		p.text(note, cx, minf(y, py + ph - 22), 13 * u, Color("#8a5a2a"), "center", 700, inner)
	_top_bar(10 + top_inset)
	if home_pointer and can_build and pops.is_empty():
		var k := fmod(main.now * 1.4, 1.0)
		p.spr("hand", tasks_btn.x + 18, tasks_btn.y + 26 + sin(k * TAU) * 8, 54, 1.0, -0.4)
	if not building.is_empty():
		var k: float = main.now - building.t0
		if k > 0.0 and not building.get("fx", false):
			building.fx = true
			var task: Dictionary = ch.tasks[building.task]
			for pr in task.props:
				var x: float = view.ox + float(pr[1]) * view.vw
				var yy: float = view.oy + float(pr[2]) * view.vh
				main.fx.sparks(x, yy, 14, 220, 26)
				main.fx.ring(x, yy, 10, 80, 0.5, Color("#fff6b0"), 6)
				main.fx.confetti(x, yy, 18, 2.2)
			main.sound("build")
		if k > 1.4:
			var finished: bool = P().built.size() >= ch.tasks.size()
			building = {}
			if finished:
				open("chapter")
			elif next_task_cost() <= int(P().stars):
				home_pointer = true


func home_pan(dx: float) -> void:
	if view.is_empty() or view.maxOff <= 0.0:
		return
	pan.x = clampf(pan.x - dx / view.maxOff, 0.0, 1.0)


func open_tasks() -> void:
	home_pointer = false
	if screen != "home":
		return
	open("tasks")


func _build_task(k: int) -> void:
	var t: Dictionary = chapter().tasks[k]
	if int(P().stars) < int(t.cost):
		toast(T("needStars", {"n": int(t.cost) - int(P().stars)}))
		return
	P().stars = int(P().stars) - int(t.cost)
	stars_shown = int(P().stars)
	P().built.append(k)
	main.save()
	close_all()
	if not pan.is_empty():
		pan.target = float(t.props[0][1])
	building = {"task": k, "t0": main.now + 0.35}


# ================================================================ PLAY
func _play_layout() -> Dictionary:
	var W: float = main.W
	var H: float = main.H
	var st: Dictionary = b.st
	var wide := W > H * 0.95 and W >= 620
	if wide:
		var side := clampf(W * 0.25, 190, 320)
		var right := clampf(W * 0.1, 78, 104)
		return {"wide": true, "side": side, "right": right, "board": Rect2(side + 10, 12, W - side - right - 20, H - 24)}
	var hud := clampf(W * 0.25, 92, 124)
	var tools := clampf(W * 0.2, 78, 100)
	var top := 8 + top_inset + hud + 6
	var avail := H - top - tools - 8
	var fr := clampf(W * 0.025, 6, 14)
	var cs := minf(minf((W - 16 - fr * 2) / st.w, (avail - fr * 2) / st.h), 78.0)
	var need: float = cs * st.h + fr * 2
	var spare := maxf(0.0, avail - need)
	return {"wide": false, "hud": hud, "tools": tools, "board": Rect2(8, top + spare * 0.82, W - 16, need)}


func play_layout() -> void:
	var L := _play_layout()
	b.layout(L.board.position.x, L.board.position.y, L.board.size.x, L.board.size.y)
	main.play_l = L


func play_draw_under() -> void:
	var W: float = main.W
	var H: float = main.H
	var L: Dictionary = main.play_l
	p.ci.draw_rect(Rect2(0, 0, W, H), Color("#3f9a4a"))
	p.ci.draw_rect(Rect2(0, 0, W, H * 0.5), Color(0.49, 0.76, 0.36, 0.5))
	if L.wide:
		p.scene_cover("header", 0, 0, L.side, H, 0.3, 0.5)
		p.ci.draw_rect(Rect2(0, 0, L.side, H), Color(0, 0, 0, 0.12))
		p.gingham(W - L.right, 0, L.right, H, 14)
	else:
		var hb: float = b.rect.y - b.rect.frame + 30
		p.scene_cover("header", 0, 0, W, hb, 0.42, 0.62)
		p.ci.draw_rect(Rect2(0, hb - 22, W, 22), Color(0.2, 0.47, 0.24, 0.35))
		p.gingham(0, H - L.tools - 10, W, L.tools + 10, 14)
		p.ci.draw_rect(Rect2(0, H - L.tools - 10, W, 3), Color(0.47, 0.16, 0.08, 0.25))
	b.draw_under(p)


func play_draw_over() -> void:
	var W: float = main.W
	var H: float = main.H
	var L: Dictionary = main.play_l
	b.draw_items(p, true)
	if L.wide:
		_side_hud(L)
	else:
		_top_hud(L)
	bubble_area = {"x": 0.0, "w": L.side, "top": 12.0, "side": true} if L.wide else {"x": 0.0, "w": W, "top": 8 + top_inset + L.hud + 4, "bottom": H - 6}
	_tools_bar(L)
	main.fx.draw_fx(p)
	main.fx.draw_parts(p)
	if tool >= 0:
		var t: Dictionary = meta().tools[tool]
		bubble("%s: %s" % [T("tool." + String(t.id)), T("tool." + String(t.id) + ".hint")], b.rect.y - 14, false)
	b.draw_tutorial(p, W, H)
	if toast_msg != "" and main.now - toast_t < 1.6:
		var a := clampf((1.6 - (main.now - toast_t)) * 3.0, 0.0, 1.0)
		var tw := minf(W - 40, 320.0)
		var ty: float = b.rect.y + b.rect.h / 2
		p.rr(W / 2 - tw / 2, ty - 24, tw, 48, 20, Color(0.08, 0.24, 0.2, 0.9 * a), Color(1, 0.94, 0.72, a), 2)
		p.text(toast_msg, W / 2, ty + 1, 20, Color(1, 0.99, 0.94, a), "center", 800, tw - 20)


func _goal_card(x: float, y: float, w: float, h: float, vertical: bool) -> void:
	var gs: Array = b.st.goals
	var n := gs.size()
	p.wood(x, y, w, h, 18)
	p.paper(x + 5, y + 5, w - 10, h - 10, 14)
	goal_pos = []
	var title := T("level", {"n": int(lvl.id)})
	if vertical:
		p.text(title, x + w / 2, y + 22, 17, Color("#0b5a4c"), "center", 900, w - 20)
		var top := y + 40
		var slot := minf(56.0, (h - 50) / n)
		for k in n:
			_slot(k, gs[k], x + w * 0.34, top + slot * (k + 0.5), minf(slot * 0.82, 46.0), x + w * 0.66)
	else:
		p.text(title, x + w / 2, y + 18, 14, Color("#0b5a4c"), "center", 900, w - 24)
		var gap := (w - 20) / n
		var size := minf(minf(h * 0.46, 44.0), gap * 0.48)
		for k in n:
			var cx := x + 10 + gap * (k + 0.5) - size * 0.32
			_slot(k, gs[k], cx, y + h * 0.6, size, cx + size * 0.95)


func _slot(k: int, g: Dictionary, x: float, y: float, size: float, tx: float) -> void:
	var t: float = main.now - bumps.get(k, -9.0)
	var pop := 1.0 + sin(t / 0.25 * PI) * 0.25 if t < 0.25 else 1.0
	p.spr(goal_sprite(g.t), x, y, size * pop)
	while goal_pos.size() <= k:
		goal_pos.append({})
	goal_pos[k] = {"x": x, "y": y, "size": size}
	var c: int = b.goals_shown[k] if k < b.goals_shown.size() else 0
	if c > 0:
		p.text(c, tx, y + 1, size * 0.62 * pop, Color("#5a2a08"), "center", 900)
	else:
		p.spr("check", tx, y, size * 0.75)


func _moves_card(x: float, y: float, w: float, h: float) -> void:
	var m: int = b.st.moves
	var low := m <= 5
	p.wood(x, y, w, h, 18)
	p.rr_shaded(x + 5, y + 5, w - 10, h - 10, 14, Color("#22b08f"), Color("#16a085"), Color("#0b6d5c"))
	p.text(T("moves"), x + w / 2, y + h * 0.26, minf(17.0, h * 0.2), Color("#e8fff4"), "center", 800)
	var pulse := 1.0 + sin(main.now * 8.0) * 0.07 if low else 1.0
	p.text(m, x + w / 2, y + h * 0.63, minf(44.0, h * 0.46) * pulse, Color("#ffb46b") if low else Color("#fffdf0"), "center", 900, 0.0, Color("#064a40"), 4)


func _top_hud(L: Dictionary) -> void:
	var W: float = main.W
	var y := 8 + top_inset
	var h: float = L.hud
	var mw := minf(110.0, W * 0.26)
	_goal_card(8, y, W - 24 - mw, h, false)
	_moves_card(W - 8 - mw, y, mw, h)


func _side_hud(L: Dictionary) -> void:
	var w: float = L.side - 20
	var H: float = main.H
	var gh := minf(70.0 + b.st.goals.size() * 56, H * 0.5)
	var mh := minf(110.0, H * 0.2)
	var y0 := H - gh - mh - 30
	_moves_card(10, y0, w, mh)
	_goal_card(10, y0 + mh + 10, w, gh, true)


func _tools_bar(L: Dictionary) -> void:
	var W: float = main.W
	var H: float = main.H
	var items: int = meta().tools.size() + 1
	var pos: Callable
	if L.wide:
		var x: float = W - L.right / 2
		var slot := minf(96.0, (H - 20) / items)
		pos = func(k): return [x, 10 + slot * (k + 0.5), minf(slot * 0.78, L.right * 0.78)]
	else:
		var y: float = H - L.tools / 2 - 6
		var slot := W / items
		pos = func(k): return [slot * (k + 0.5), y, minf(slot * 0.8, L.tools * 0.72)]
	var g: Array = pos.call(0)
	p.round_button("pause", g[0], g[1], g[2] * 0.82, "gear", _open_pause, {"iconScale": 0.7})
	for k in meta().tools.size():
		var t: Dictionary = meta().tools[k]
		var q: Array = pos.call(k + 1)
		var key: String = main.TOOL_KEYS[k]
		if not unlocked(key):
			var lv_need := int(meta().unlocks[key].level)
			p.round_button("tool%d" % k, q[0], q[1], q[2], "lock", func(): toast(T("unlocksAt", {"n": lv_need})), {"disabled": true, "iconScale": 0.5})
			continue
		var kk: int = k
		p.round_button("tool%d" % k, q[0], q[1], q[2], t.sprite, func(): pick_tool(kk), {"active": tool == k, "iconScale": 0.78})
		var c := int(P().tools[k])
		p.badge(q[0] + q[2] * 0.34, q[1] + q[2] * 0.3, maxf(11.0, q[2] * 0.17), c if c > 0 else "+", Color("#ffd84a") if c > 0 else Color("#8ee06a"))
		if b.tut.get("tool", -1) == k and tool != k and pops.is_empty():
			p.spr("hand", q[0] + q[2] * 0.3, q[1] - q[2] * 0.55 + sin(main.now * 6.0) * 6, q[2] * 0.8, 1.0, PI)


func _open_pause() -> void:
	if not b.busy:
		open("pause")


func bubble(msg: String, y_bottom: float, avatar: bool) -> void:
	var W: float = main.W
	var A: Dictionary = bubble_area if not bubble_area.is_empty() else {"x": 0.0, "w": W, "top": 8.0, "bottom": main.H - 8}
	var w := minf(A.w - 16, 420.0)
	var lines := p.wrap_lines(msg, w - (96.0 if avatar else 34.0), 17, 800)
	var h := maxf(74.0 if avatar else 46.0, lines.size() * 21 + 24)
	var x: float = A.x + (A.w - w) / 2
	var y := y_bottom - h
	if A.get("side", false):
		y = A.top
	elif y < A.top:
		y = A.bottom - h
	p.rr(x, y + 4, w, h, 18, Color(0.24, 0.1, 0.02, 0.4))
	p.rr(x, y, w, h, 18, Color("#fffaf0"), Color("#a2601f"), 2.5)
	var tx := x + w / 2
	if avatar:
		p.circle(x + 40, y + h / 2, 32, Color("#e08a3a"))
		p.spr("avatar", x + 40, y + h / 2, 60)
		tx = x + 78 + (w - 88) / 2
	for k in lines.size():
		p.text(lines[k], tx, y + h / 2 + (k - (lines.size() - 1) / 2.0) * 21, 17, Color("#5a2a08"), "center", 800, w - (92.0 if avatar else 24.0))


# ---------------------------------------------------------------- flow
func open_start() -> void:
	home_pointer = false
	if P().run != null:
		resume()
		return
	if main.lives() <= 0:
		open("lives")
		return
	open("start", {"lvl": level_def(int(P().level)), "pick": [false, false, false]})


func start_level(lv: Dictionary, pick: Array) -> void:
	close_all()
	var first: bool = not P().seen.has("lv%d" % int(lv.id))
	var seed: int = 1000 + int(lv.id) if lv.get("tutorial") != null and first else (int(Time.get_unix_time_from_system() * 1000.0) ^ (int(P().tries) * 7919)) & 0xFFFFFFFF
	P().tries = int(P().tries) + 1
	lvl = lv
	var st := M3.create(lv, seed)
	b.load_state(st)
	screen = "play"
	fade_t = main.now
	tool = -1
	cont = 0
	banner = {}
	bumps = {}
	main.fx.clear()
	play_layout()
	for id in b.sprites:
		var sp: Dictionary = b.sprites[id]
		var y0: float = sp.y - st.h - 1 - (st.w - sp.x) * 0.15
		sp.mv = {"kind": "fall", "x0": sp.x, "y0": y0, "x1": sp.x, "y1": sp.y, "t0": main.now + 0.15 + sp.x * 0.03, "dur": sqrt(2.0 * (sp.y - y0) / 60.0)}
	var kinds: Array = []
	for k in 3:
		if pick[k] and int(P().boosts[k]) > 0:
			P().boosts[k] = int(P().boosts[k]) - 1
			kinds.append([M3.LH, M3.MIX, M3.JELLY][k])
	P().run = {"id": int(lv.id), "st": st, "cont": 0}
	main.save()
	b.busy = true
	var after_boost := func():
		_save_run()
		_setup_tutorial(lv, first)
	var intro := func():
		if not kinds.is_empty():
			b.run(M3.prelevel(st, kinds), after_boost)
		else:
			_setup_tutorial(lv, first)
	main.later(0.9, intro)


func resume() -> void:
	var r: Dictionary = P().run
	var lv := level_def(int(r.id))
	lvl = lv
	var st: Dictionary = main.fix_state(r.st)
	r.st = st
	cont = int(r.get("cont", 0))
	b.load_state(st)
	screen = "play"
	fade_t = main.now
	tool = -1
	banner = {}
	bumps = {}
	main.fx.clear()
	play_layout()
	if M3.won(st):
		_victory()
		return
	if int(st.moves) <= 0:
		open("fail")


func _setup_tutorial(lv: Dictionary, first: bool) -> void:
	b.busy = false
	b.tut = {}
	var u = lv.get("unlock")
	if u != null and not P().seen.has("u" + str(u)):
		P().seen["u" + str(u)] = 1
		var gift := int(meta().unlocks[u].gift)
		if u == "boost":
			for k in 3:
				P().boosts[k] = int(P().boosts[k]) + gift
		else:
			var idx: int = main.TOOL_KEYS.find(u)
			P().tools[idx] = int(P().tools[idx]) + gift
		main.save()
	var t = lv.get("tutorial")
	if t == null or not first:
		return
	if t.has("move"):
		b.tut = {"move": [int(t.move[0]), int(t.move[1])], "text": t.text}
	elif t.get("kind") in ["basket", "cream", "jar"]:
		var m := M3.goal_move(b.st)
		b.tut = {"move": m, "text": t.text} if not m.is_empty() else {"text": t.text}
	elif t.get("kind") == "spoon":
		b.tut = {"tool": 0, "text": t.text}
	else:
		b.tut = {"text": t.text, "soft": true}


func _save_run() -> void:
	if P().run == null:
		return
	P().run.st = b.st
	P().run.cont = cont
	main.save()


func swap(a: int, c: int) -> void:
	var r := M3.swap(b.st, a, c)
	if not r.ok:
		return
	if b.tut.has("move") or b.tut.has("soft"):
		b.tut = {}
	_mark_seen()
	b.run(r.steps, _after_turn)


func tap_power(c: int) -> void:
	var r := M3.tap(b.st, c)
	if not r.ok:
		return
	if b.tut.has("soft"):
		b.tut = {}
	_mark_seen()
	b.run(r.steps, _after_turn)


func _mark_seen() -> void:
	var key := "lv%d" % int(lvl.id)
	if not P().seen.has(key):
		P().seen[key] = 1
		main.save()


func pick_tool(k: int) -> void:
	if b.busy:
		return
	if tool == k:
		tool = -1
		return
	if int(P().tools[k]) <= 0:
		open("shop", {"focus": k})
		return
	if k == 3:
		P().tools[k] = int(P().tools[k]) - 1
		var r := M3.tool(b.st, 3, 0)
		b.run(r.steps, _after_turn)
		return
	tool = k
	main.sound("click")


func use_tool(c: int) -> void:
	var k := tool
	if k < 0 or int(P().tools[k]) <= 0:
		tool = -1
		return
	var r := M3.tool(b.st, k, c)
	tool = -1
	if not r.ok:
		return
	P().tools[k] = int(P().tools[k]) - 1
	if b.tut.get("tool", -1) == k:
		b.tut = {}
	main.sound("click")
	b.run(r.steps, _after_turn)


func _after_turn() -> void:
	_save_run()
	var st: Dictionary = b.st
	if M3.won(st):
		_victory()
		return
	if int(st.moves) <= 0:
		var show_fail := func():
			if screen == "play" and b.st == st and pops.is_empty():
				open("fail")
		main.later(0.35, show_fail)


func _victory() -> void:
	P().run = null
	var st: Dictionary = b.st
	var bonus_moves: int = st.moves
	var coins := mini(int(ec().winMax), int(ec().winBase) + int(ec().winPerMove) * bonus_moves)
	if int(lvl.id) == int(P().level):
		P().level = int(P().level) + 1
		P().stars = int(P().stars) + 1
	P().coins = int(P().coins) + coins
	main.save()
	banner = {"t0": main.now, "text": T("yummy")}
	main.sound("win")
	main.fx.confetti(main.W * 0.25, main.H * 0.55, 40, 1.4)
	main.fx.confetti(main.W * 0.75, main.H * 0.55, 40, 1.4)
	var done := func():
		skip_hint = false
		open("win", {"coins": coins})
	var party := func():
		banner = {}
		var res := M3.celebrate(st)
		if res.steps.is_empty():
			done.call()
			return
		skip_hint = true
		b.run(res.steps, done)
	main.later(1.3, party)


func go_home(from_win: bool) -> void:
	close_all()
	screen = "home"
	fade_t = main.now
	tool = -1
	b.tut = {}
	b.st = {}
	main.fx.clear()
	if from_win:
		main.later(0.25, _reward_flight)
	else:
		stars_shown = int(P().stars)


func _star_landed() -> void:
	stars_shown = int(P().stars)
	main.sound("star")
	main.fx.sparks(star_pos.x, star_pos.y, 10, 160, 22)
	if next_task_cost() <= int(P().stars) and not chapter_done():
		home_pointer = true


func _coin_landed() -> void:
	main.sound("coin", 1.0 + randf() * 0.2, 0.4)


func _reward_flight() -> void:
	var W: float = main.W
	var H: float = main.H
	main.fx.fly("star", W / 2, H * 0.45, star_pos.x, star_pos.y, 90, 0.8, 0.0, _star_landed, 34)
	for k in 6:
		main.fx.fly("coin", W / 2 + (randf() - 0.5) * 80, H * 0.5, coin_pos.x, coin_pos.y, 40, 0.7, 0.2 + k * 0.06, _coin_landed, 26)


func _quit_level() -> void:
	if P().run != null and not b.st.is_empty() and int(b.st.used) > 0:
		main.lose_life()
	P().run = null
	main.save()
	go_home(false)


# ================================================================ POPUPS
func _pop_start(pp: Dictionary) -> void:
	var lv: Dictionary = pp.lvl
	var is_open := unlocked("boost")
	var c := _card(380, 414 if is_open else 374, T("level", {"n": int(lv.id)}), true)
	var cx: float = main.W / 2
	var y: float = c.y + 50
	y += 4
	p.rr(c.x + 28, y, c.w - 56, 104, 16, Color(0.63, 0.39, 0.16, 0.12), Color(0.63, 0.39, 0.16, 0.35), 1.5)
	p.text(T("goal"), cx, y + 18, 17, Color("#0b5a4c"), "center", 900)
	var pre := M3.create(lv, 1)
	_goal_row(pre.goals, cx, y + 64, 46)
	y += 122
	p.text(T("startBoosts"), cx, y + 4, 16, Color("#0b5a4c"), "center", 900)
	y += 46
	for k in 3:
		var bst: Dictionary = meta().boosts[k]
		var x := cx + (k - 1) * 84
		var d := 66.0
		if not is_open:
			p.round_button("boost%d" % k, x, y, d, "lock", func(): toast(T("unlocksAt", {"n": int(meta().unlocks.boost.level)})), {"disabled": true, "iconScale": 0.5})
			continue
		var cnt := int(P().boosts[k])
		var kk: int = k
		var toggle := func():
			if int(P().boosts[kk]) <= 0:
				open("shop", {"boost": kk})
				return
			pp.pick[kk] = not pp.pick[kk]
			main.sound("click")
		p.round_button("boost%d" % k, x, y, d, bst.sprite, toggle, {"active": pp.pick[k], "iconScale": 0.74})
		if pp.pick[k]:
			p.spr("check", x + d * 0.34, y - d * 0.32, 30)
		p.badge(x + d * 0.34, y + d * 0.3, 13, cnt if cnt > 0 else "+", Color("#ffd84a") if cnt > 0 else Color("#8ee06a"))
	if not is_open:
		p.text(T("unlocksAt", {"n": int(meta().unlocks.boost.level)}), cx, y + 46, 13, Color("#8a5a2a"), "center", 700)
	var t = lv.get("tutorial")
	if t != null and t.get("kind") == "boost" and is_open and not P().seen.has("bt%d" % int(lv.id)):
		p.spr("hand", cx + 20, y + 50 + sin(main.now * 6.0) * 5, 52, 1.0, -0.3)
	y += 60 if is_open else 64
	var go := func():
		P().seen["bt%d" % int(lv.id)] = 1
		start_level(lv, pp.pick)
	p.button("go", T("play"), cx - 110, minf(y, c.y + c.h - 78), 220, 60, go, "green", {"size": 28, "pulse": true})
	_card_end(c)


func _pop_tasks(_pp: Dictionary) -> void:
	var ch := chapter()
	var list: Array = []
	for k in ch.tasks.size():
		if not P().built.has(k):
			list.append(k)
	var rows := maxi(1, list.size())
	var rh := 62.0
	var c := _card(400, 150 + rows * rh, main.ch_text("name"), true)
	var cx: float = main.W / 2
	var y: float = c.y + 50
	var head := T("tasksDone", {"a": P().built.size(), "b": ch.tasks.size(), "c": int(P().stars)})
	p.text(head, cx - 14, y, 16, Color("#6b3410"), "center", 800, c.w - 80)
	p.spr("star", cx - 14 + minf(c.w - 80, p.text_width(head, 16)) / 2 + 16, y, 26)
	y += 26
	if list.is_empty():
		p.para(main.ch_text("done"), cx, y + 40, c.w - 60, 17, Color("#0b5a4c"))
	for n in list.size():
		var k: int = list[n]
		var t: Dictionary = ch.tasks[k]
		var ry := y + n * rh
		p.rr(c.x + 22, ry, c.w - 44, rh - 8, 14, Color(0.63, 0.39, 0.16, 0.10 if n % 2 else 0.16))
		p.spr(t.props[0][0], c.x + 50, ry + (rh - 8) / 2, 42)
		var tw: float = c.w - 78 - 112
		var lines := p.wrap_lines(main.task_name(k), tw, 15, 800)
		var nl := mini(2, lines.size())
		for j in nl:
			p.text(lines[j], c.x + 78, ry + (rh - 8) / 2 + (j - (nl - 1) / 2.0) * 17, 15, Color("#4a2208"), "left", 800, tw)
		var can := int(P().stars) >= int(t.cost)
		p.button("task%d" % k, str(int(t.cost)), c.x + c.w - 112, ry + 6, 84, rh - 20, func(): _build_task(k), "green" if can else "off", {"icon": "star", "size": 20, "pulse": can and n == 0})
	if not chapter_done() and not list.is_empty() and next_task_cost() > int(P().stars):
		var go := func():
			close()
			open_start()
		p.button("tasks-play", T("playForStars"), cx - 130, c.y + c.h - 70, 260, 52, go, "green", {"size": 20})
	_card_end(c)


func _pop_chapter(_pp: Dictionary) -> void:
	var ch := chapter()
	var c := _card(390, 420, T("chapterDone"), false)
	var cx: float = main.W / 2
	var glow_r := 70 + sin(main.now * 3.0) * 6
	p.spr("fx_glow", cx, c.y + 130, (glow_r + 30) * 2.2, 0.9, 0.0, Color(1, 0.94, 0.6))
	p.spr("t_basket", cx, c.y + 130, 120)
	p.para(main.ch_text("done"), cx, c.y + 230, c.w - 60, 17, Color("#4a2208"))
	p.text(T("reward"), cx, c.y + 280, 16, Color("#0b5a4c"), "center", 900)
	p.spr("coin", cx - 110, c.y + 316, 36)
	p.text("+%d" % int(ec().chapterCoins), cx - 70, c.y + 317, 20, Color("#5a2a08"), "center", 900)
	for k in meta().tools.size():
		p.spr(meta().tools[k].sprite, cx - 10 + k * 40, c.y + 316, 34)
	var claim := func():
		P().coins = int(P().coins) + int(ec().chapterCoins)
		for k in 4:
			P().tools[k] = int(P().tools[k]) + 1
		var last: bool = int(P().chapter) >= meta().chapters.size() - 1
		if not last:
			scene_fade = {"from": ch.scene, "t0": main.now}
			P().chapter = int(P().chapter) + 1
			P().built = []
			pan = {}
		main.save()
		close()
		main.sound("coin")
	p.button("chapter-ok", T("next"), cx - 100, c.y + c.h - 76, 200, 56, claim, "green", {"size": 26, "pulse": true})
	_card_end(c)


func _pop_win(pp: Dictionary) -> void:
	if lvl.is_empty():
		close()
		return
	var c := _card(370, 400, T("level", {"n": int(lvl.id)}), false)
	var cx: float = main.W / 2
	var cy: float = c.y + 140
	for k in 12:
		var a: float = main.now * 0.4 + k * PI / 6
		p.poly(PackedVector2Array([Vector2(cx, cy), Vector2(cx + cos(a - 0.13) * 120, cy + sin(a - 0.13) * 120), Vector2(cx + cos(a + 0.13) * 120, cy + sin(a + 0.13) * 120)]), Color(1, 0.82, 0.31, 0.22))
	var k2 := clampf((main.now - pp.t0 - 0.2) / 0.5, 0.0, 1.0)
	p.spr("star_big", cx, cy, 150 * ease_elastic(k2))
	p.text(T("great"), cx, c.y + 58, 34, Color("#ffd24a"), "center", 900, 0.0, Color("#7a3d12"), 6)
	p.text("+1", cx + 70, cy + 52, 30, Color("#fffdf0"), "center", 900, 0.0, Color("#7a3d12"), 5)
	p.spr("coin", cx - 40, c.y + 262, 38)
	p.text("+%d" % int(pp.coins), cx + 12, c.y + 263, 26, Color("#5a2a08"), "center", 900)
	p.button("win-next", T("next"), cx - 100, c.y + c.h - 82, 200, 58, func(): go_home(true), "green", {"size": 28, "pulse": true})
	_card_end(c)


func _pop_fail(_pp: Dictionary) -> void:
	if b.st.is_empty():
		close()
		return
	var st: Dictionary = b.st
	var costs: Array = ec().continueCost
	var cost := int(costs[mini(cont, costs.size() - 1)])
	var can_buy := cont < costs.size()
	var c := _card(380, 380, T("outOfMoves"), false)
	var cx: float = main.W / 2
	p.text(T("leftToCollect"), cx, c.y + 62, 17, Color("#6b3410"), "center", 800)
	var left: Array = st.goals.filter(func(g): return int(g.n) > 0)
	_goal_row(left, cx, c.y + 118, 50)
	if can_buy:
		p.text(T("moreMoves", {"n": int(ec().continueMoves)}), cx, c.y + 180, 18, Color("#0b5a4c"), "center", 900, c.w - 40)
		var can := int(P().coins) >= cost
		var buy := func():
			if int(P().coins) < cost:
				open("shop")
				return
			P().coins = int(P().coins) - cost
			cont += 1
			st.moves = int(st.moves) + int(ec().continueMoves)
			_save_run()
			close()
			main.sound("coin")
		p.button("cont", str(cost), cx - 110, c.y + 208, 220, 58, buy, "green" if can else "off", {"icon": "coin", "size": 26})
		if not can:
			p.text(T("noCoins"), cx, c.y + 280, 14, Color("#b0402a"), "center", 800)
	var give_up := func():
		main.lose_life()
		P().run = null
		main.save()
		close()
		open("lost")
		main.sound("lose")
	p.button("giveup", T("giveUp"), cx - 90, c.y + c.h - 72, 180, 50, give_up, "berry", {"size": 22})
	_card_end(c)


func _pop_lost(_pp: Dictionary) -> void:
	var c := _card(360, 320, T("level", {"n": int(lvl.get("id", 0))}), false)
	var cx: float = main.W / 2
	p.text(T("failed"), cx, c.y + 66, 26, Color("#b0402a"), "center", 900)
	p.spr("life", cx - 26, c.y + 130, 64, 0.5)
	p.text("−1", cx + 26, c.y + 132, 30, Color("#b0402a"), "center", 900)
	if main.lives() > 0:
		var retry := func():
			close()
			open("start", {"lvl": lvl, "pick": [false, false, false]})
		p.button("retry", T("retry"), cx - 100, c.y + 180, 200, 56, retry, "green", {"size": 26, "pulse": true})
	else:
		p.text(T("nextLife", {"t": main.clock(main.next_life_in())}), cx, c.y + 205, 16, Color("#6b3410"), "center", 800)
	p.button("lost-home", T("home"), cx - 80, c.y + c.h - 66, 160, 46, func(): go_home(false), "light", {"size": 20})
	_card_end(c)


func _pop_lives(_pp: Dictionary) -> void:
	var lives: int = main.lives()
	var c := _card(360, 330, T("lives"), true)
	var cx: float = main.W / 2
	for k in int(ec().maxLives):
		p.spr("life", cx + (k - 2) * 50, c.y + 90, 46, 1.0 if k < lives else 0.25)
	p.text(T("livesFull") if lives >= int(ec().maxLives) else T("nextIn", {"t": main.clock(main.next_life_in())}), cx, c.y + 145, 18, Color("#6b3410"), "center", 800)
	p.text(T("lifeRule"), cx, c.y + 175, 14, Color("#8a5a2a"), "center", 700, c.w - 40)
	if lives < int(ec().maxLives):
		var can := int(P().coins) >= int(ec().refillCost)
		var refill := func():
			if int(P().coins) < int(ec().refillCost):
				return
			P().coins = int(P().coins) - int(ec().refillCost)
			P().lost = []
			main.save()
			main.sound("coin")
			close()
		p.button("refill", T("refill", {"n": int(ec().refillCost)}), cx - 125, c.y + 210, 250, 56, refill, "green" if can else "off", {"icon": "coin", "size": 20})
	else:
		p.button("lives-ok", T("ok"), cx - 90, c.y + 215, 180, 52, close, "green", {"size": 24})
	_card_end(c)


func _pop_shop(pp: Dictionary) -> void:
	var items: Array = []
	for k in 4:
		items.append({"kind": "tool", "k": k, "t": meta().tools[k], "price": int(ec().toolPrice[k]), "open": unlocked(main.TOOL_KEYS[k]), "have": int(P().tools[k])})
	for k in 3:
		items.append({"kind": "boost", "k": k, "t": meta().boosts[k], "price": int(ec().boostPrice[k]), "open": unlocked("boost"), "have": int(P().boosts[k])})
	var c := _card(400, 520, T("shop"), true)
	var cx: float = main.W / 2
	p.spr("coin", cx - 40, c.y + 56, 32)
	p.text(int(P().coins), cx + 4, c.y + 57, 22, Color("#5a2a08"), "left", 900)
	var cw: float = (c.w - 50) / 2
	var rh := 98.0
	for n in items.size():
		var it: Dictionary = items[n]
		var x: float = c.x + 25 + (n % 2) * cw
		var y: float = c.y + 84 + (n / 2) * rh
		var focus: bool = (it.kind == "tool" and pp.get("focus", -1) == it.k) or (it.kind == "boost" and pp.get("boost", -1) == it.k)
		p.rr(x + 4, y, cw - 8, rh - 10, 14, Color(1, 0.82, 0.31, 0.35) if focus else Color(0.63, 0.39, 0.16, 0.12), Color("#e0a030") if focus else Color(0, 0, 0, 0), 2)
		p.spr(it.t.sprite, x + 34, y + 34, 50, 1.0 if it.open else 0.4)
		p.text(T("tool." + String(it.t.id)) if it.kind == "tool" else T("p." + String(it.t.id)), x + 64, y + 22, 14, Color("#4a2208"), "left", 800, cw - 76)
		p.text(T("have", {"n": it.have}), x + 64, y + 44, 13, Color("#8a5a2a"), "left", 700, cw - 76)
		if not it.open:
			p.text(T("locked"), x + cw / 2, y + 72, 13, Color("#8a5a2a"), "center", 800, cw - 20)
			continue
		var can := int(P().coins) >= int(it.price)
		var buy := func():
			if int(P().coins) < int(it.price):
				toast(T("noCoins"))
				return
			P().coins = int(P().coins) - int(it.price)
			if it.kind == "tool":
				P().tools[it.k] = int(P().tools[it.k]) + 1
			else:
				P().boosts[it.k] = int(P().boosts[it.k]) + 1
			main.save()
			main.sound("coin")
		p.button("buy%s%d" % [it.kind, it.k], str(it.price), x + 12, y + 56, cw - 32, 30, buy, "gold" if can else "off", {"icon": "coin", "size": 16, "iconSize": 22})
	p.text(T("coinsInfo"), cx, c.y + c.h - 30, 13, Color("#8a5a2a"), "center", 700, c.w - 40)
	_card_end(c)


func _pop_pause(_pp: Dictionary) -> void:
	var c := _card(340, 360, T("pause"), true)
	var cx: float = main.W / 2
	p.button("resume", T("continue"), cx - 120, c.y + 60, 240, 56, close, "green", {"size": 24})
	p.button("snd", T("soundOn" if P().sound else "soundOff"), cx - 120, c.y + 128, 240, 50, _toggle_sound, "light", {"size": 20})
	p.button("help", T("howTo"), cx - 120, c.y + 190, 240, 50, func(): open("help"), "light", {"size": 20})
	p.button("quit", T("quitLevel"), cx - 120, c.y + 252, 240, 50, _ask_quit, "berry", {"size": 20})
	_card_end(c)


func _toggle_sound() -> void:
	P().sound = not P().sound
	main.save()


func _ask_quit() -> void:
	if not b.st.is_empty() and int(b.st.used) > 0:
		open("quit")
	else:
		_quit_level()


func _pop_quit(_pp: Dictionary) -> void:
	var c := _card(340, 280, T("quitAsk"), true)
	var cx: float = main.W / 2
	p.para(T("quitWarn"), cx, c.y + 90, c.w - 60, 18, Color("#4a2208"))
	p.button("stay", T("keepPlaying"), cx - 120, c.y + 140, 240, 52, close_all, "green", {"size": 22})
	p.button("leave", T("leave"), cx - 100, c.y + 205, 200, 46, _quit_level, "berry", {"icon": "life", "size": 18})
	_card_end(c)


func _pop_settings(_pp: Dictionary) -> void:
	var c := _card(340, 400, T("settings"), true)
	var cx: float = main.W / 2
	p.button("snd", T("soundOn" if P().sound else "soundOff"), cx - 120, c.y + 64, 240, 52, _toggle_sound, "light", {"size": 20})
	p.button("lang", T("language") + ": " + main.lang_name(main.lang), cx - 120, c.y + 128, 240, 52, func(): open("lang", {"page": -1}), "light", {"size": 20})
	p.button("help", T("howTo"), cx - 120, c.y + 192, 240, 52, func(): open("help"), "light", {"size": 20})
	p.text(T("saved") if main.storage_ok else T("noStorage"), cx, c.y + 276, 13, Color("#8a5a2a"), "center", 700, c.w - 40)
	p.text(T("title") + " · 4.1", cx, c.y + 300, 13, Color("#8a5a2a"), "center", 700, c.w - 40)
	p.button("set-ok", T("done"), cx - 90, c.y + c.h - 70, 180, 50, close, "green", {"size": 22})
	_card_end(c)


## Language list, paged so it works without scrolling: "device language"
## first (two cells wide), then all 70 languages by their own names.
func _pop_lang(pp: Dictionary) -> void:
	var c := _card(400, 620, T("language"), true)
	var cx: float = main.W / 2
	var rh := 46.0
	var cols := 2
	var rows := maxi(3, int(floor((c.h - 150.0) / rh)))
	var per := rows * cols
	var list: Array = [{"code": "auto", "name": T("langAuto") + " · " + main.lang_name(main.device_lang())}]
	list.append_array(main.LANGS)
	var pages := int(ceil(float(list.size() + 1) / float(per)))
	var cur: String = String(P().get("lang", "auto"))
	if int(pp.page) < 0:
		var idx := 0
		for i in list.size():
			if String(list[i].code) == cur:
				idx = i
		pp.page = (idx + 1) / per
	var page: int = int(pp.page)
	var cw: float = (c.w - 48) / cols
	var top: float = c.y + 56
	var from := 0 if page == 0 else page * per - 1
	var to := mini(list.size(), per - 1 if page == 0 else from + per)
	for k in range(from, to):
		var l: Dictionary = list[k]
		var code: String = String(l.code)
		var on := code == cur
		var pick := func():
			P().lang = code
			main.save()
			main.apply_lang()
		if code == "auto":
			p.button("lang-auto", String(l.name), c.x + 27, top, c.w - 54, rh - 8, pick, "green" if on else "light", {"size": 17})
			continue
		var slot: int = (k - from) + (1 if page == 0 else 0)
		var x: float = c.x + 24 + (slot % cols) * cw
		var y: float = top + (slot / cols) * rh
		p.button("lang-" + code, String(l.name), x + 3, y, cw - 6, rh - 8, pick, "green" if on else "light", {"size": 17})
	var by: float = c.y + c.h - 70
	var prev := func(): pp.page = (int(pp.page) + pages - 1) % pages
	var next := func(): pp.page = (int(pp.page) + 1) % pages
	p.button("lang-prev", "‹", c.x + 24, by, 64, 50, prev, "teal", {"size": 30})
	p.text("%d / %d" % [page + 1, pages], cx, by + 25, 18, Color("#6b3410"), "center", 900)
	p.button("lang-next", "›", c.x + c.w - 88, by, 64, 50, next, "teal", {"size": 30})
	_card_end(c)


func _pop_help(_pp: Dictionary) -> void:
	var c := _card(410, 560, T("howTo"), true)
	var cx: float = main.W / 2
	p.para(T("helpIntro"), cx, c.y + 70, c.w - 50, 15, Color("#4a2208"))
	var k := 0
	for pw in meta().powers:
		var y: float = c.y + 120 + k * 82
		p.rr(c.x + 20, y, c.w - 40, 72, 14, Color(0.63, 0.39, 0.16, 0.12))
		p.spr(pw.sprite, c.x + 54, y + 36, 54)
		p.text("%s — %s" % [T(String(pw.key)), T(String(pw.key) + ".how")], c.x + 92, y + 20, 16, Color("#0b5a4c"), "left", 900, c.w - 120)
		var lines := p.wrap_lines(T(String(pw.key) + ".does"), c.w - 124, 13, 700)
		for j in mini(2, lines.size()):
			p.text(lines[j], c.x + 92, y + 42 + j * 16, 13, Color("#4a2208"), "left", 700, c.w - 120)
		k += 1
	p.para(T("helpOutro"), cx, c.y + c.h - 50, c.w - 50, 14, Color("#6b3410"))
	_card_end(c)


func _pop_welcome(_pp: Dictionary) -> void:
	var c := _card(380, 420, T("hello"), false)
	var cx: float = main.W / 2
	p.circle(cx, c.y + 120, 73, Color("#e08a3a"))
	p.spr("avatar", cx, c.y + 120, 136)
	p.para(T("welcome"), cx, c.y + 255, c.w - 60, 17, Color("#4a2208"))
	var go := func():
		P().seen.welcome = 1
		main.save()
		close()
		open_start()
	p.button("welcome-go", T("letsGo"), cx - 110, c.y + c.h - 84, 220, 60, go, "green", {"size": 28, "pulse": true})
	_card_end(c)


# ================================================================ draw root
func update(dt: float) -> void:
	if not pan.is_empty() and pan.has("target"):
		pan.x += (pan.target - pan.x) * minf(1.0, dt * 4.0)
		if absf(pan.target - pan.x) < 0.002:
			pan.erase("target")


## Under layer: everything below the board items.
func draw_under() -> void:
	p.zones = []
	if screen == "home":
		_home_draw()
	else:
		play_layout()
		play_draw_under()


## Over layer: HUD, effects, pop-ups.
func draw_over() -> void:
	if screen == "play" and not b.st.is_empty():
		play_draw_over()
	main.fx.draw_flyers(p)
	if not pops.is_empty():
		p.zones = []
		var pp: Dictionary = pops[pops.size() - 1]
		call("_pop_" + String(pp.kind), pp)
	if not banner.is_empty():
		_draw_banner()
	if skip_hint and b.busy:
		p.text(T("tapSkip"), main.W / 2, main.H - 40, 18, Color("#fffdf0"), "center", 900, 0.0, Color("#064a40"), 4)
		p.zone("skip", 0, 0, main.W, main.H, b.fast_forward)
	if screen == "home":
		main.fx.draw_parts(p)
	var f: float = main.now - fade_t
	if f < 0.35:
		p.ci.draw_rect(Rect2(0, 0, main.W, main.H), Color(0.02, 0.16, 0.13, 1.0 - f / 0.35))


func _draw_banner() -> void:
	var k := clampf((main.now - banner.t0) / 0.45, 0.0, 1.0)
	var W: float = main.W
	var H: float = main.H
	p.ci.draw_rect(Rect2(0, 0, W, H), Color(0.03, 0.12, 0.09, 0.45 * k))
	var s := maxf(0.01, ease_back(k))
	var cy := H * 0.42
	p.push_xf(Transform2D(0.0, Vector2(s, s), 0.0, Vector2(W / 2, cy) * (1.0 - s)))
	p.circle(W / 2, cy - 96, 62, Color("#ffd24a"))
	p.spr("avatar", W / 2, cy - 96, 116)
	_ribbon("", W / 2, cy + 14, minf(W - 30, 360.0))
	p.text(banner.text, W / 2, cy + 12, 46, Color("#fff5b8"), "center", 900, 0.0, Color("#7a3d12"), 7)
	p.reset_xf()
