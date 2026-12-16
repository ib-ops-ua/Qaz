# ============================================================
# MODULE: Board view (native client)
# FILE: src/board_view.gd
#
# PURPOSE:
# Draws the board and plays the steps returned by M3 (swap, clear
# waves, falls, shuffles); drags, taps, hints and the tutorial
# overlay. Port of web/board.js. The rules state is always ahead of
# the picture, so the view keeps its own copy of what is on screen.
# ============================================================
class_name BoardView
extends RefCounted

const T_LINE := 0.045
const T_FLY := 0.5
const T_CHARGE := 0.3
const T_BEAM := 0.035
const FRUIT := ["t_strawberry", "t_blueberry", "t_lemon", "t_mint", "t_cookie"]
## Mixer (radius 2) and two mixers (3) stir the board; bigger blasts are jelly + jelly.
const SWIRL_MAX := 3

var main
var st: Dictionary = {}
var rect := {"x": 0.0, "y": 0.0, "cs": 40.0, "w": 0.0, "h": 0.0, "frame": 8.0}
var sprites: Dictionary = {}
var vb: Array = []
var vc: Array = []
var vk: Array = []
var vh: Array = []
var vq: Array = []
var honey_in: Array = []
var shake_t: Array = []
var goals_shown: Array = []
var play: Dictionary = {}
var busy := false
var sel := -1
var drag: Dictionary = {}
var idle := 0.0
var hint: Array = []
var tut: Dictionary = {}
var wave := 0
var skip := false
var jars := false
var top: Array = []
var swirls: Array = []


func _init(m) -> void:
	main = m


static func sprite_of(v: int) -> String:
	if v >= 0 and v <= 4:
		return FRUIT[v]
	if v == M3.LH or v == M3.LV:
		return "t_lemonade"
	if v == M3.MIX:
		return "t_mixer"
	if v == M3.PLANE:
		return "t_plane"
	if v == M3.JELLY:
		return "t_jelly"
	if v == M3.SUPER:
		return "t_super"
	if v == M3.JAR:
		return "t_jar"
	if M3.is_shell(v):
		return "t_shell%d" % (v - M3.SHELL + 1)
	if v == M3.SAMOVAR:
		return "t_samovar"
	return ""


func load_state(s: Dictionary) -> void:
	st = s
	sprites = {}
	for i in st.n:
		if st.item[i] != M3.EMPTY:
			sprites[st.ids[i]] = {"id": st.ids[i], "v": st.item[i], "x": float(i % st.w), "y": float(i / st.w), "s": 1.0}
	vb = st.basket.duplicate()
	vc = st.cream.duplicate()
	vk = st.caramel.duplicate()
	vh = st.honey.duplicate()
	vq = st.charge.duplicate()
	shake_t = []
	honey_in = []
	for i in st.n:
		shake_t.append(-9.0)
		honey_in.append(-9.0)
	goals_shown = []
	for g in st.goals:
		goals_shown.append(g.n)
	play = {}
	busy = false
	sel = -1
	drag = {}
	idle = 0.0
	hint = []
	skip = false
	jars = M3.goal_left(st, M3.G_JAR) or st.goals.any(func(g): return g.t == M3.G_JAR)
	top = []
	for x in st.w:
		var t := 0
		while t < st.h and not st.exists[t * st.w + x]:
			t += 1
		top.append(t)


func sync() -> void:
	var seen := {}
	for i in st.n:
		if st.item[i] == M3.EMPTY:
			continue
		var id: int = st.ids[i]
		seen[id] = true
		var sp: Dictionary = sprites.get(id, {})
		if sp.is_empty() or sp.has("die"):
			sp = {"id": id, "s": 1.0}
			sprites[id] = sp
		sp.v = st.item[i]
		sp.x = float(i % st.w)
		sp.y = float(i / st.w)
		sp.erase("mv")
	for id in sprites.keys():
		if not seen.has(id) and not sprites[id].has("die"):
			sprites.erase(id)
	vb = st.basket.duplicate()
	vc = st.cream.duplicate()
	vk = st.caramel.duplicate()
	vh = st.honey.duplicate()
	vq = st.charge.duplicate()
	goals_shown = []
	for g in st.goals:
		goals_shown.append(g.n)


# ---------------------------------------------------------------- geometry
func layout(x: float, y: float, w: float, h: float) -> void:
	var frame := clampf(w * 0.025, 6.0, 14.0)
	var cs := minf(minf((w - frame * 2) / st.w, (h - frame * 2) / st.h), 78.0)
	var bw: float = cs * st.w
	var bh: float = cs * st.h
	rect = {"x": x + (w - bw) / 2, "y": y + (h - bh) / 2, "cs": cs, "w": bw, "h": bh, "frame": frame}


func px(i: int) -> float:
	return rect.x + (i % st.w + 0.5) * rect.cs


func py(i: int) -> float:
	return rect.y + (i / st.w + 0.5) * rect.cs


func cell_at(x: float, y: float) -> int:
	if st.is_empty():
		return -1
	var cx := int(floor((x - rect.x) / rect.cs))
	var cy := int(floor((y - rect.y) / rect.cs))
	if cx < 0 or cy < 0 or cx >= st.w or cy >= st.h:
		return -1
	var i: int = cy * st.w + cx
	return i if st.exists[i] else -1


# ---------------------------------------------------------------- drawing
func _union(p: Paint, grow: float, col: Color, dy := 0.0) -> void:
	var cs: float = rect.cs
	for i in st.n:
		if not st.exists[i]:
			continue
		var x: float = rect.x + (i % st.w) * cs
		var y: float = rect.y + (i / st.w) * cs
		p.rr(x - grow, y - grow + dy, cs + grow * 2, cs + grow * 2, grow + cs * 0.12, col)


func draw_under(p: Paint) -> void:
	var cs: float = rect.cs
	var fr: float = rect.frame
	_union(p, fr + 1, Color(0.27, 0.12, 0.02, 0.55), 6)
	_union(p, fr, Color("#cf8238"))
	_union(p, fr - 2, Color("#e09a52"))
	_union(p, fr * 0.45, Color("#5b2c0c"))
	# Cells: one even colour under the fruit, no chequer pattern.
	for i in st.n:
		if st.exists[i]:
			p.ci.draw_rect(Rect2(rect.x + (i % st.w) * cs - 0.5, rect.y + (i / st.w) * cs - 0.5, cs + 1, cs + 1), Color("#0d7062"))
	for i in st.n:
		if not st.exists[i] or vc[i] == 0:
			continue
		var x := px(i)
		var y := py(i)
		if vc[i] >= 2:
			p.rr(x - cs * 0.5 + 1, y - cs * 0.5 + 1, cs - 2, cs - 2, cs * 0.22, Color("#c43e72"))
			p.spr("t_cream", x, y - cs * 0.02, cs * 1.02)
			var sb := StyleBoxFlat.new()
			sb.draw_center = false
			sb.border_color = Color(1, 1, 1, 0.85)
			sb.set_border_width_all(2)
			sb.set_corner_radius_all(int(cs * 0.2))
			p.ci.draw_style_box(sb, Rect2(x - cs * 0.44, y - cs * 0.44, cs * 0.88, cs * 0.88))
		else:
			p.spr("t_cream", x, y, cs)
	# Honey puddles (they grow in when they spread).
	for i in st.n:
		if not st.exists[i] or vh[i] == 0:
			continue
		var k := clampf((main.now - honey_in[i]) / 0.45, 0.0, 1.0)
		p.spr("t_honeytile", px(i), py(i), cs * 1.02 * Ui.ease_back(k), 0.95)
	if jars:
		for x in st.w:
			var b := -1
			var yy: int = st.h - 1
			while yy >= 0:
				if st.exists[yy * st.w + x]:
					b = yy * st.w + x
					break
				yy -= 1
			if b < 0:
				continue
			var ax := px(b)
			var ay := py(b) + cs * 0.5 + fr * 0.5 + 3
			var s := minf(fr * 1.2, cs * 0.2) + 4 + sin(main.now * 4 + x) * 1.5
			var pts := PackedVector2Array([Vector2(ax - s, ay - s * 0.5), Vector2(ax + s, ay - s * 0.5), Vector2(ax, ay + s * 0.6)])
			p.poly(pts, Color("#ffe36a"))
			p.ci.draw_polyline(PackedVector2Array([pts[0], pts[1], pts[2], pts[0]]), Color("#7a3d12"), 1.5, true)
	for i in st.n:
		if not st.exists[i] or vb[i] == 0:
			continue
		var age: float = main.now - shake_t[i]
		var wob := sin(age * 50.0) * (0.3 - age) * 0.5 if age < 0.3 else 0.0
		var x := px(i)
		var y := py(i)
		p.spr("t_basket", x, y, cs * 0.98, 1.0, wob)
		if vb[i] >= 2:
			p.ci.draw_set_transform_matrix(p.xf * Transform2D(wob, Vector2(x, y)))
			p.ci.draw_rect(Rect2(-cs * 0.46, -cs * 0.06, cs * 0.92, cs * 0.13), Color("#d8324a"))
			p.ci.draw_rect(Rect2(-cs * 0.065, -cs * 0.42, cs * 0.13, cs * 0.82), Color("#d8324a"))
			p.ci.draw_rect(Rect2(-cs * 0.46, -cs * 0.06, cs * 0.92, cs * 0.03), Color(1, 1, 1, 0.55))
			p.circle(-cs * 0.1, -cs * 0.08, cs * 0.1, Color("#ef4a5e"))
			p.circle(cs * 0.1, -cs * 0.08, cs * 0.1, Color("#ef4a5e"))
			p.ci.draw_set_transform_matrix(p.xf)
	if sel >= 0 and not busy:
		_glow(p, sel, Color("#ffd84a"), 1.0)


func _glow(p: Paint, i: int, col: Color, a: float) -> void:
	var cs: float = rect.cs
	var x := px(i)
	var y := py(i)
	p.rr(x - cs * 0.48, y - cs * 0.48, cs * 0.96, cs * 0.96, cs * 0.22, Color(1, 0.9, 0.47, 0.25 * a), Color(col, a), 3.0)


func draw_mask(p: Paint) -> void:
	var cs: float = rect.cs
	for i in st.n:
		if st.exists[i]:
			p.ci.draw_rect(Rect2(rect.x + (i % st.w) * cs - 0.5, rect.y + (i / st.w) * cs - 0.5, cs + 1, cs + 1), Color.WHITE)


func draw_items(p: Paint, outside: bool) -> void:
	for sp in sprites.values():
		_draw_item(p, sp, outside)
	if outside:
		return
	# Caramel glaze over locked fruit.
	var cs: float = rect.cs
	for i in st.n:
		if not st.exists[i] or vk[i] == 0:
			continue
		var age: float = main.now - shake_t[i]
		var wob := sin(age * 50.0) * (0.3 - age) * 0.4 if age < 0.3 else 0.0
		p.spr("t_caramel2" if vk[i] >= 2 else "t_caramel1", px(i), py(i), cs, 1.0, wob)


func _place(sp: Dictionary) -> Dictionary:
	var cs: float = rect.cs
	var x: float = sp.x
	var y: float = sp.y
	var s: float = sp.get("s", 1.0)
	var a := 1.0
	var rot := 0.0
	var now: float = main.now
	if sp.has("mv"):
		var m: Dictionary = sp.mv
		var k := clampf((now - m.t0) / m.dur, 0.0, 1.0)
		if m.kind == "fall":
			var e := k * k
			x = lerpf(m.x0, m.x1, e)
			y = lerpf(m.y0, m.y1, e)
			if k >= 1.0 and not sp.has("land"):
				sp.land = now
		elif m.kind == "arc":
			var e := Fx.ease_inout(k)
			x = lerpf(m.x0, m.x1, e)
			y = lerpf(m.y0, m.y1, e) - sin(k * PI) * 1.2
			s *= 1.0 - sin(k * PI) * 0.3
		elif m.kind == "bounce":
			var e := sin(k * PI) * 0.42
			x = lerpf(m.x0, m.x1, e)
			y = lerpf(m.y0, m.y1, e)
		else:
			var e := Fx.ease_inout(k)
			x = lerpf(m.x0, m.x1, e)
			y = lerpf(m.y0, m.y1, e)
		if k >= 1.0:
			# A refused swap (bounce) ends back where it started.
			var back: bool = m.kind == "bounce"
			sp.x = m.x0 if back else m.x1
			sp.y = m.y0 if back else m.y1
			sp.erase("mv")
	if sp.has("land"):
		var k: float = (now - sp.land) / 0.16
		if k < 1.0:
			s *= 1.0 - sin(k * PI) * 0.08
		else:
			sp.erase("land")
	if sp.has("born"):
		var k: float = (now - sp.born) / 0.32
		if k < 1.0:
			var c := 1.7
			var t := clampf(k, 0.0, 1.0)
			s *= maxf(0.01, 1.0 + (c + 1.0) * pow(t - 1.0, 3.0) + c * pow(t - 1.0, 2.0))
		else:
			sp.erase("born")
	if sp.has("die"):
		var d: Dictionary = sp.die
		var k := clampf((now - d.t0) / d.dur, 0.0, 1.0)
		if d.kind == "pop":
			s *= (1.0 + k * 0.6) if k < 0.3 else (1.18 * (1.0 - (k - 0.3) / 0.7))
			a = 1.0 - k * 0.3
		elif d.kind == "merge":
			x = lerpf(x, d.tx, k * k)
			y = lerpf(y, d.ty, k * k)
			s *= 1.0 - k * 0.4
			a = 1.0 - k
		elif d.kind == "fire":
			s *= 1.0 + k * 0.5
			a = 1.0 - k
		elif d.kind == "exit":
			y += k * k * 1.2
			s *= 1.0 - k * 0.3
			a = 1.0 - k
		elif d.kind == "swirl":
			# Pulled into the mixer bowl: circle the centre while sinking into it.
			var e := k * k
			var ang: float = d.a0 + e * 5.5 + k * 1.5
			var rad: float = d.r0 * (1.0 - e)
			x = d.cx + cos(ang) * rad
			y = d.cy + sin(ang) * rad
			s *= 1.0 - e * 0.85
			a = 1.0 - maxf(0.0, (k - 0.65) / 0.35)
			rot = k * 7.0
		if k >= 1.0:
			sp.gone = true
			return {}
	if not hint.is_empty() and not busy and not sp.has("die") and (hint[0] == sp.get("cell", -2) or hint[1] == sp.get("cell", -2)):
		rot = sin(now * 14.0) * 0.12 * maxf(0.0, sin(now * 2.2))
	return {"x": rect.x + (x + 0.5) * cs, "y": rect.y + (y + 0.5) * cs, "s": s, "a": a, "rot": rot}


func _draw_item(p: Paint, sp: Dictionary, outside: bool) -> void:
	var is_exit: bool = sp.has("die") and sp.die.kind == "exit"
	if is_exit != outside:
		return
	sp.cell = -1 if sp.has("mv") else int(sp.y) * st.w + int(sp.x)
	var q := _place(sp)
	if q.is_empty():
		return
	var cs: float = rect.cs
	var v: int = sp.v
	var name := sprite_of(v)
	if name == "":
		return
	if M3.is_power(v):
		var pulse := 0.85 + sin(main.now * 4.0 + sp.id) * 0.15
		p.spr("fx_glow", q.x, q.y, cs * 1.25, 0.75 * pulse * q.a, 0.0, Color(1, 0.95, 0.6))
	var size: float = cs * (0.9 if M3.is_fruit(v) else 0.92) * q.s
	if v == M3.LH:
		p.spr(name, q.x, q.y, size * 0.86, q.a, q.rot)
		_arrows(p, q.x, q.y, cs * q.s, false, q.a)
	elif v == M3.LV:
		p.spr(name, q.x, q.y, size * 0.86, q.a, q.rot)
		_arrows(p, q.x, q.y, cs * q.s, true, q.a)
	elif v == M3.SAMOVAR:
		var ci: int = int(sp.y) * st.w + int(sp.x)
		var ch: int = vq[ci] if ci >= 0 and ci < vq.size() else 0
		var jig := sin(main.now * 30.0) * cs * 0.015 if ch >= 2 else 0.0
		p.spr("t_samovar_hot" if ch >= 2 else name, q.x, q.y + jig, size, q.a, q.rot)
		for k in 3:
			var dx := (k - 1) * cs * 0.2
			p.circle(q.x + dx, q.y + cs * 0.4, cs * 0.085, Color("#5a2a08"))
			p.circle(q.x + dx, q.y + cs * 0.4, cs * 0.065, Color("#ffcf3a") if k < ch else Color(0.16, 0.08, 0.02, 0.55))
	elif v == M3.PLANE:
		main.fx.plane(p, q.x, q.y + sin(main.now * 3.0 + float(sp.id)) * cs * 0.025, size * 1.02, q.a, q.rot, false, 14.0, main.now)
	else:
		p.spr(name, q.x, q.y, size, q.a, q.rot)


func _arrows(p: Paint, x: float, y: float, cs: float, vertical: bool, a: float) -> void:
	p.ci.draw_set_transform_matrix(p.xf * Transform2D(PI / 2 if vertical else 0.0, Vector2(x, y)))
	for sgn in [-1.0, 1.0]:
		var pts := PackedVector2Array([Vector2(sgn * cs * 0.49, 0), Vector2(sgn * cs * 0.33, -cs * 0.12), Vector2(sgn * cs * 0.33, cs * 0.12)])
		p.poly(pts, Color(1, 0.96, 0.54, a))
		p.ci.draw_polyline(PackedVector2Array([pts[0], pts[1], pts[2], pts[0]]), Color(0.54, 0.29, 0.04, a), 1.4, true)
	p.ci.draw_set_transform_matrix(p.xf)


func cleanup() -> void:
	for id in sprites.keys():
		if sprites[id].get("gone", false):
			sprites.erase(id)


# ---------------------------------------------------------------- playback
func run(steps: Array, done: Callable) -> void:
	play = {"steps": steps, "i": -1, "done": done, "t": 0.0, "dur": 0.0, "evs": [], "ei": 0}
	busy = true
	sel = -1
	hint = []
	idle = 0.0
	wave = 0
	skip = false
	_next()


func fast_forward() -> void:
	if not play.is_empty():
		skip = true


func _next() -> void:
	var p := play
	p.i += 1
	if p.i >= p.steps.size():
		play = {}
		busy = false
		sync()
		if p.done.is_valid():
			p.done.call()
		return
	var s: Dictionary = p.steps[p.i]
	p.t = 0.0
	if skip:
		_apply_quiet(s)
		_next()
		return
	var now: float = main.now
	match s.t:
		"swap":
			for pair in [[s.ida, s.a, s.b], [s.idb, s.b, s.a]]:
				if sprites.has(pair[0]):
					sprites[pair[0]].mv = {"kind": "slide", "x0": float(pair[1] % st.w), "y0": float(pair[1] / st.w), "x1": float(pair[2] % st.w), "y1": float(pair[2] / st.w), "t0": now, "dur": 0.16}
			main.sound("swap")
			p.dur = 0.16
		"clear":
			var evs: Array = s.ev.duplicate()
			evs.sort_custom(func(a, b): return a.d < b.d)
			p.evs = evs
			p.ei = 0
			p.dur = maxf(0.12, s.dur + 0.14)
			swirls = []
			for e in s.ev:
				if e.e == "blast" and e.r <= SWIRL_MAX:
					swirls.append({"cx": float(e.i % st.w), "cy": float(e.i / st.w), "r": e.r, "d": e.d})
					p.dur = maxf(p.dur, e.d + 0.62)
			for e in s.ev:
				if e.e == "pop" or e.e == "merge":
					wave += 1
					# Long cascades get a word of praise and a small buzz.
					if wave == 4 or wave == 7:
						main.ui.toast(main.T("yummy" if wave == 4 else "great"))
						main.buzz(25 if wave == 4 else 45)
					break
		"fall":
			var longest := 0.0
			var g := 60.0
			for m in s.moves:
				if not sprites.has(m.id):
					continue
				var y0 := float(m.from / st.w)
				var y1 := float(m.to / st.w)
				var dur := sqrt(2.0 * maxf(0.3, y1 - y0) / g) + 0.02
				sprites[m.id].mv = {"kind": "fall", "x0": float(m.from % st.w), "y0": y0, "x1": float(m.to % st.w), "y1": y1, "t0": now, "dur": dur}
				longest = maxf(longest, dur)
			for n in s.spawns:
				var x1 := float(n.cell % st.w)
				var y1 := float(n.cell / st.w)
				var y0: float = top[n.col] - n.depth
				var dur := sqrt(2.0 * (y1 - y0) / g) + 0.02
				sprites[n.id] = {"id": n.id, "v": n.v, "x": x1, "y": y0, "s": 1.0, "mv": {"kind": "fall", "x0": x1, "y0": y0, "x1": x1, "y1": y1, "t0": now, "dur": dur}}
				longest = maxf(longest, dur)
			p.dur = longest + 0.03
		"shuffle":
			for m in s.moves:
				if sprites.has(m.id):
					sprites[m.id].mv = {"kind": "arc", "x0": float(m.from % st.w), "y0": float(m.from / st.w), "x1": float(m.to % st.w), "y1": float(m.to / st.w), "t0": now, "dur": 0.55}
			for r in s.recolor:
				var id: int = st.ids[r.i]
				if sprites.has(id):
					sprites[id].v = r.v
			main.ui.toast(main.T("shuffling"))
			main.sound("swap", 0.7)
			p.dur = 0.6


func _apply_quiet(s: Dictionary) -> void:
	if s.t != "clear":
		return
	for e in s.ev:
		if e.e == "basket":
			vb[e.i] = e.hp
		elif e.e == "cream":
			vc[e.i] = e.hp
		elif e.e == "caramel":
			vk[e.i] = e.hp
		elif e.e == "honey":
			vh[e.i] = e.hp
		elif e.e == "charge":
			vq[e.i] = int(e.hp) % 3
		elif e.e == "goal":
			goals_shown[e.g] = maxi(0, goals_shown[e.g] - 1)


func update(dt: float) -> void:
	cleanup()
	if play.is_empty():
		if not st.is_empty() and not busy and tut.is_empty() and main.ui.can_hint():
			idle += dt
			if idle > 6.0 and hint.is_empty():
				hint = M3.find_move(st)
				if hint.is_empty():
					for i in st.n:
						if M3.is_power(st.item[i]):
							hint = [i, i]
							break
		return
	if skip:
		_apply_quiet(play.steps[play.i])
		main.fx.clear()
		_next()
		return
	play.t += dt
	var s: Dictionary = play.steps[play.i]
	if s.t == "clear":
		while play.ei < play.evs.size() and play.evs[play.ei].d <= play.t:
			_apply(play.evs[play.ei])
			play.ei += 1
	if play.t >= play.dur:
		if s.t == "clear":
			while play.ei < play.evs.size():
				_apply(play.evs[play.ei])
				play.ei += 1
		_next()


func _swirl_of(e: Dictionary) -> Dictionary:
	var x: int = e.i % st.w
	var y: int = e.i / st.w
	for z in swirls:
		if e.d < z.d - 0.000001 or e.d > z.d + 1.0:
			continue
		if maxf(absf(x - z.cx), absf(y - z.cy)) <= z.r:
			return z
	return {}


func _cx(z: Dictionary) -> float:
	return rect.x + (z.cx + 0.5) * rect.cs


func _cy(z: Dictionary) -> float:
	return rect.y + (z.cy + 0.5) * rect.cs


func _apply(e: Dictionary) -> void:
	var cs: float = rect.cs
	var now: float = main.now
	var fx: Fx = main.fx
	var sp: Dictionary = sprites.get(e.get("id", -1), {})
	match e.e:
		"pop":
			var z := _swirl_of(e)
			if not z.is_empty():
				var x0 := float(e.i % st.w)
				var y0 := float(e.i / st.w)
				if not sp.is_empty():
					sp.die = {"kind": "swirl", "t0": now, "dur": 0.55, "cx": z.cx, "cy": z.cy, "a0": atan2(y0 - z.cy, x0 - z.cx), "r0": Vector2(x0 - z.cx, y0 - z.cy).length()}
				if e.v >= 0 and e.v <= 4:
					fx.spin(px(e.i), py(e.i), _cx(z), _cy(z), 4, cs * 3.0, cs * 0.09, "", Fx.JUICE[e.v])
				return
			if not sp.is_empty():
				sp.die = {"kind": "pop", "t0": now, "dur": 0.24}
			if e.v >= 0 and e.v <= 4:
				fx.burst(px(e.i), py(e.i), Fx.JUICE[e.v], 7, cs * 4.0, cs * 0.09)
				fx.sparks(px(e.i), py(e.i), 2, cs * 2.2, cs * 0.3)
			main.sound("pop", 1.0 + mini(10, wave - 1) * 0.07, 0.6)
		"merge":
			if not sp.is_empty():
				if e.to >= 0:
					sp.die = {"kind": "merge", "t0": now, "dur": 0.16, "tx": float(e.to % st.w), "ty": float(e.to / st.w)}
				else:
					sp.die = {"kind": "pop", "t0": now, "dur": 0.24}
			main.sound("pop", 1.0 + mini(10, wave - 1) * 0.07, 0.5)
		"fire":
			# A mixer hands over to its whirlpool, which draws the spinning mixer itself.
			if not sp.is_empty():
				sp.die = {"kind": "fire", "t0": now, "dur": 0.08 if e.v == M3.MIX else 0.18}
			if e.v != M3.MIX:
				fx.flash(px(e.i), py(e.i), cs * 0.9, 0.25)
		"exit":
			if not sp.is_empty():
				sp.die = {"kind": "exit", "t0": now, "dur": 0.4}
			fx.sparks(px(e.i), py(e.i) + cs * 0.4, 8, cs * 3.0, cs * 0.35)
			main.sound("jar")
		"make":
			var x := float(e.i % st.w)
			var y := float(e.i / st.w)
			for o in sprites.values():
				if not o.has("die") and not o.has("mv") and o.x == x and o.y == y and o.id != e.id:
					o.die = {"kind": "fire", "t0": now, "dur": 0.15}
			sprites[e.id] = {"id": e.id, "v": e.v, "x": x, "y": y, "s": 1.0, "born": now}
			if e.has("from"):
				fx.beam(px(e.from), py(e.from), px(e.i), py(e.i), 0.0, 0.25)
			fx.ring(px(e.i), py(e.i), cs * 0.2, cs * 0.9, 0.35, Color("#fff6b0"), 5.0)
			fx.sparks(px(e.i), py(e.i), 5, cs * 2.5, cs * 0.35)
			if e.has("fromMoves"):
				main.sound("click", 1.4)
			else:
				main.sound("make")
		"basket":
			vb[e.i] = e.hp
			shake_t[e.i] = now
			var zb := _swirl_of(e)
			if not zb.is_empty():
				fx.spin(px(e.i), py(e.i), _cx(zb), _cy(zb), 4 if e.hp > 0 else 9, cs * 3.2, cs * 0.35, "fx_wicker", Color.WHITE)
				main.sound("basket", 1.2, 0.5)
				return
			fx.debris(px(e.i), py(e.i), "fx_wicker", 4 if e.hp > 0 else 10, cs * 3.5, cs * 0.35)
			main.sound("basket", 1.2 if e.hp > 0 else 1.0)
		"cream":
			vc[e.i] = e.hp
			var zc := _swirl_of(e)
			if not zc.is_empty():
				fx.spin(px(e.i), py(e.i), _cx(zc), _cy(zc), 4, cs * 3.0, cs * 0.4, "fx_cream", Color.WHITE)
				return
			fx.debris(px(e.i), py(e.i), "fx_cream", 5, cs * 3.0, cs * 0.4)
			main.sound("cream")
		"caramel":
			vk[e.i] = e.hp
			shake_t[e.i] = now
			fx.debris(px(e.i), py(e.i), "fx_chip", 4 if e.hp > 0 else 8, cs * 3.0, cs * 0.3)
			fx.flash(px(e.i), py(e.i), cs * 0.8, 0.2)
			main.sound("basket", 1.5, 0.6)
		"honey":
			vh[e.i] = e.hp
			if e.has("spread"):
				honey_in[e.i] = now
				fx.ring(px(e.i), py(e.i), cs * 0.2, cs * 0.7, 0.4, Color("#ffc12e"), 5.0)
				main.sound("cream", 0.7)
			else:
				fx.burst(px(e.i), py(e.i), Color("#ffb21e"), 6, cs * 3.0, cs * 0.1)
				main.sound("cream", 1.2, 0.6)
		"shell":
			if not sp.is_empty() and e.hp > 0:
				sp.v = M3.SHELL + int(e.hp) - 1
			fx.debris(px(e.i), py(e.i), "fx_chip", 5 if e.hp > 0 else 11, cs * 3.5, cs * 0.35)
			fx.shake = maxf(fx.shake, 0.1)
			main.sound("basket", 0.8)
		"crack":
			if not sp.is_empty():
				sp.die = {"kind": "pop", "t0": now, "dur": 0.22}
		"charge":
			vq[e.i] = int(e.hp) % 3
			fx.ring(px(e.i), py(e.i), cs * 0.3, cs * 0.8, 0.3, Color("#ffd76a"), 5.0)
			main.sound("click", 0.8 + e.hp * 0.15)
		"boil":
			fx.flash(px(e.i), py(e.i), cs * 1.6, 0.35)
			fx.ring(px(e.i), py(e.i), cs * 0.3, cs * 1.8, 0.45, Color.WHITE, 9.0)
			fx.burst(px(e.i), py(e.i) - cs * 0.3, Color.WHITE, 10, cs * 3.0, cs * 0.12)
			fx.shake = maxf(fx.shake, 0.2)
			main.sound("make", 0.7)
			main.buzz(20)
		"goal":
			var to: Dictionary = main.ui.goal_slot(e.g)
			var g: int = e.g
			var arrive := func():
				if g < goals_shown.size():
					goals_shown[g] = maxi(0, goals_shown[g] - 1)
				main.ui.bump_goal(g)
				main.sound("goal", 1.0 + randf() * 0.2, 0.5)
			fx.fly(main.ui.goal_sprite(e.v), px(e.i), py(e.i), to.x, to.y, cs * 0.8, 0.5 + randf() * 0.12, 0.05, arrive, to.size)
		"line":
			var x: float = rect.x + (e.x + 0.5) * cs
			var y: float = rect.y + (e.y + 0.5) * cs
			fx.streak(x, y, e.vert == 1, cs / T_LINE, maxf(st.w, st.h) * cs, Rect2(rect.x - 20, rect.y - 20, rect.w + 40, rect.h + 40))
			fx.shake = maxf(fx.shake, 0.25)
			main.sound("line")
			main.buzz(15)
		"blast":
			if e.r <= SWIRL_MAX:
				# The mixer stirs instead of exploding: a whirlpool that pulls fruit in.
				var bx := px(e.i)
				var by := py(e.i)
				fx.swirl(bx, by, cs * (e.r + 0.55), 0.8, cs)
				fx.spin(bx + cs * 0.4, by, bx, by, 10, cs * 4.0, cs * 0.12, "", Color("#fff3d6"))
				fx.spin(bx - cs * 0.4, by, bx, by, 8, cs * 4.0, cs * 0.12, "", Color("#ffb3cc"))
				fx.shake = maxf(fx.shake, 0.12)
				main.sound("mix")
				main.buzz(25)
				return
			var big: bool = e.r >= 3
			fx.flash(px(e.i), py(e.i), cs * (e.r + 1), 0.4)
			fx.ring(px(e.i), py(e.i), cs * 0.3, cs * (e.r + 0.6), 0.45, Color("#fff3b0"), 14.0 if big else 9.0)
			fx.sparks(px(e.i), py(e.i), 22 if big else 12, cs * 6.0, cs * 0.45)
			fx.shake = maxf(fx.shake, 0.8 if big else 0.5)
			main.sound("blast")
			main.buzz(60 if big else 30)
		"fly":
			fx.flight("t_plane", px(e.i), py(e.i), px(e.to), py(e.to), T_FLY, cs * 0.95, sprite_of(e.carry) if e.carry >= 0 else "")
			fx.pop("p_poof", px(e.i), py(e.i), cs * 0.6, cs * 1.3, 0.4, 0.0, 0.5)
			fx.pop("p_poof", px(e.to), py(e.to), cs * 0.5, cs * 1.5, 0.45, T_FLY, 0.5)
			main.sound("plane")
			main.buzz(15)
		"beam":
			fx.flash(px(e.i), py(e.i), cs * 1.4, T_CHARGE + 0.1)
			fx.pop("p_glow", px(e.i), py(e.i), cs * 0.8, cs * 2.8, T_CHARGE + 0.35, 0.0, 1.5, true)
			fx.pop("p_confetti", px(e.i), py(e.i), cs * 0.8, cs * 2.4, 0.7, T_CHARGE, 0.6)
			var gold: bool = e.has("gold")
			fx.ring(px(e.i), py(e.i), cs * 1.2, cs * 0.2, T_CHARGE, Color("#ffd23a") if gold else Color("#ff9ae6"), 6.0)
			var k := 0
			for t in e.list:
				fx.beam(px(e.i), py(e.i), px(t), py(t), T_CHARGE + k * T_BEAM * (0.6 if gold else 1.0), 0.28)
				k += 1
			main.sound("jelly")
			main.buzz(40)
		"combo":
			fx.flash(px(e.i), py(e.i), cs * 2.0, 0.35)
			fx.ring(px(e.i), py(e.i), cs * 0.3, cs * 1.6, 0.35, Color.WHITE, 10.0)
			main.sound("make", 0.8)


# ---------------------------------------------------------------- input
func _neighbor(a: int, b: int) -> bool:
	var w: int = st.w
	return absi(a % w - b % w) + absi(a / w - b / w) == 1


func allowed(a: int, b: int) -> bool:
	if tut.is_empty() or not tut.has("move"):
		return true
	var m: Array = tut.move
	return (a == m[0] and b == m[1]) or (a == m[1] and b == m[0])


func down(x: float, y: float) -> bool:
	if st.is_empty() or busy:
		return false
	var c := cell_at(x, y)
	if c < 0:
		return false
	idle = 0.0
	hint = []
	if main.ui.tool >= 0:
		main.ui.use_tool(c)
		return true
	if tut.has("move") and not tut.move.has(c):
		return true
	drag = {"cell": c, "x": x, "y": y, "moved": false}
	return true


func move(x: float, y: float) -> void:
	if drag.is_empty() or drag.moved or busy:
		return
	var dx: float = x - drag.x
	var dy: float = y - drag.y
	if maxf(absf(dx), absf(dy)) < rect.cs * 0.32:
		return
	drag.moved = true
	var w: int = st.w
	var c: int = drag.cell
	var cx: int = c % w
	var j: int
	if absf(dx) > absf(dy):
		j = (c + 1 if cx < w - 1 else -1) if dx > 0 else (c - 1 if cx > 0 else -1)
	else:
		j = c + w if dy > 0 else c - w
	if j < 0 or j >= st.n or not st.exists[j]:
		return
	sel = -1
	_attempt(c, j)


func up(x: float, y: float) -> void:
	var d := drag
	drag = {}
	if d.is_empty() or d.moved or busy:
		return
	var c := cell_at(x, y)
	if c != d.cell:
		return
	if sel >= 0 and sel != c and _neighbor(sel, c):
		var a := sel
		sel = -1
		_attempt(a, c)
		return
	if st.caramel[c] > 0:
		sel = -1
		shake_t[c] = main.now
		main.sound("bad", 1.2, 0.5)
		return
	if M3.is_power(st.item[c]) and not tut.has("move"):
		sel = -1
		main.ui.tap_power(c)
		return
	if not M3.movable(st.item[c]):
		sel = -1
		return
	sel = -1 if sel == c else c
	main.sound("click", 1.2, 0.4)


func _attempt(a: int, b: int) -> void:
	if not allowed(a, b) or not M3.can_swap(st, a, b):
		_bounce(a, b)
		return
	main.ui.swap(a, b)


func _bounce(a: int, b: int) -> void:
	var w: int = st.w
	for pair in [[a, b], [b, a]]:
		var i: int = pair[0]
		var j: int = pair[1]
		for sp in sprites.values():
			if not sp.has("die") and not sp.has("mv") and int(sp.x) == i % w and int(sp.y) == i / w:
				sp.mv = {"kind": "bounce", "x0": float(i % w), "y0": float(i / w), "x1": float(j % w), "y1": float(j / w), "t0": main.now, "dur": 0.26}
				break
	main.sound("bad")


# ---------------------------------------------------------------- tutorial
func draw_tutorial(p: Paint, W: float, H: float) -> void:
	if tut.is_empty() or busy:
		return
	var cs: float = rect.cs
	if tut.has("move"):
		var a: int = tut.move[0]
		var b: int = tut.move[1]
		# Dim everything except the two highlighted cells (four bands around their box).
		var x0 := minf(px(a), px(b)) - cs * 0.52
		var y0 := minf(py(a), py(b)) - cs * 0.52
		var x1 := maxf(px(a), px(b)) + cs * 0.52
		var y1 := maxf(py(a), py(b)) + cs * 0.52
		var dim := Color(0.04, 0.12, 0.1, 0.55)
		p.ci.draw_rect(Rect2(0, 0, W, y0), dim)
		p.ci.draw_rect(Rect2(0, y1, W, H - y1), dim)
		p.ci.draw_rect(Rect2(0, y0, x0, y1 - y0), dim)
		p.ci.draw_rect(Rect2(x1, y0, W - x1, y1 - y0), dim)
		for i in [a, b]:
			_glow(p, i, Color("#fff2a0"), 0.6 + sin(main.now * 6.0) * 0.4)
		var k := fmod(main.now, 1.6) / 1.6
		var e := Fx.ease_inout(clampf(k * 1.4, 0.0, 1.0))
		var hx := lerpf(px(a), px(b), e) + cs * 0.25
		var hy := lerpf(py(a), py(b), e) + cs * 0.35
		p.spr("hand", hx, hy, cs * 1.1, (1.0 - k) / 0.15 if k > 0.85 else 1.0, -0.3)
	if tut.has("text"):
		main.ui.bubble(main.T(tut.text), rect.y - 12, true)
