# ============================================================
# MODULE: Visual effects (native client)
# FILE: src/fx.gd
#
# PURPOSE:
# Particles, icons flying to the HUD, lemonade streaks, mixer waves,
# plane flights, jelly beams, confetti and screen shake. Port of
# web/fx.js; effects never change game rules.
# ============================================================
class_name Fx
extends RefCounted

const JUICE := [Color("#ff3346"), Color("#3d6cff"), Color("#ffd52e"), Color("#58d23e"), Color("#e0a050")]
const CONFETTI := [Color("#ff4f6a"), Color("#ffd23a"), Color("#3fd14a"), Color("#2f8cff"), Color("#ff8fd0"), Color("#ffffff")]

var parts: Array = []
var flyers: Array = []
var fx: Array = []
var shake := 0.0


func clear() -> void:
	parts.clear()
	flyers.clear()
	fx.clear()
	shake = 0.0


func burst(x: float, y: float, color: Color, n: int, speed: float, size: float) -> void:
	for k in n:
		var a := randf() * TAU
		var v := speed * (0.4 + randf() * 0.8)
		parts.append({"x": x, "y": y, "vx": cos(a) * v, "vy": sin(a) * v - speed * 0.3, "g": speed * 2.2, "t": 0.0,
			"life": 0.35 + randf() * 0.3, "size": size * (0.5 + randf() * 0.6), "color": color, "kind": "dot"})


func sparks(x: float, y: float, n: int, speed: float, size: float) -> void:
	for k in n:
		var a := randf() * TAU
		var v := speed * (0.3 + randf())
		parts.append({"x": x, "y": y, "vx": cos(a) * v, "vy": sin(a) * v, "g": 0.0, "t": 0.0, "life": 0.3 + randf() * 0.35,
			"size": size * (0.5 + randf() * 0.7), "sprite": "fx_spark", "rot": randf() * 6.0, "vr": 4.0})


func debris(x: float, y: float, sprite: String, n: int, speed: float, size: float) -> void:
	for k in n:
		var a := -PI / 2 + (randf() - 0.5) * 2.6
		var v := speed * (0.5 + randf() * 0.8)
		parts.append({"x": x, "y": y, "vx": cos(a) * v, "vy": sin(a) * v, "g": speed * 3.0, "t": 0.0, "life": 0.55 + randf() * 0.35,
			"size": size * (0.6 + randf() * 0.6), "sprite": sprite, "rot": randf() * 6.0, "vr": (randf() - 0.5) * 14.0})


func confetti(x: float, y: float, n: int, spread: float) -> void:
	for k in n:
		var a := -PI / 2 + (randf() - 0.5) * spread
		var v := 380.0 + randf() * 420.0
		parts.append({"x": x, "y": y, "vx": cos(a) * v, "vy": sin(a) * v, "g": 620.0, "drag": 1.6, "t": 0.0, "life": 1.6 + randf() * 0.8,
			"size": 7.0 + randf() * 6.0, "kind": "paper", "color": CONFETTI[k % CONFETTI.size()], "rot": randf() * 6.0, "vr": (randf() - 0.5) * 16.0})


func ring(x: float, y: float, r0: float, r1: float, dur: float, color := Color.WHITE, width := 6.0) -> void:
	fx.append({"kind": "ring", "x": x, "y": y, "r0": r0, "r1": r1, "t": 0.0, "dur": dur, "color": color, "width": width})


func flash(x: float, y: float, r: float, dur := 0.3) -> void:
	fx.append({"kind": "flash", "x": x, "y": y, "r": r, "t": 0.0, "dur": dur})


func streak(x: float, y: float, vertical: bool, speed: float, len_max: float, clip: Rect2) -> void:
	fx.append({"kind": "streak", "x": x, "y": y, "vertical": vertical, "speed": speed, "t": 0.0, "dur": len_max / speed + 0.25, "lenMax": len_max, "clip": clip})


## Mixer whirlpool: spinning cream spirals and a vibrating mixer in the middle.
func swirl(x: float, y: float, r: float, dur: float, size: float) -> void:
	fx.append({"kind": "swirl", "x": x, "y": y, "r": r, "t": 0.0, "dur": dur, "size": size})


## Bits thrown around a centre: tangential speed makes them circle outwards.
func spin(x: float, y: float, cx: float, cy: float, n: int, speed: float, size: float, sprite: String, color: Color) -> void:
	var a0 := atan2(y - cy, x - cx)
	for k in n:
		var a := a0 + (randf() - 0.5) * 0.8
		var v := speed * (0.6 + randf() * 0.7)
		var q := {"x": x, "y": y, "vx": -sin(a) * v + cos(a) * v * 0.25, "vy": cos(a) * v + sin(a) * v * 0.25,
			"g": 0.0, "drag": 2.2, "t": 0.0, "life": 0.45 + randf() * 0.3, "size": size * (0.5 + randf() * 0.6), "rot": randf() * 6.0, "vr": 10.0}
		if sprite != "":
			q.sprite = sprite
		else:
			q.color = color
			q.kind = "dot"
		parts.append(q)


## A sprite that grows and fades in place (glow, puff, splash).
func pop(sprite: String, x: float, y: float, s0: float, s1: float, dur: float, delay := 0.0, spin := 0.0, add := false) -> void:
	fx.append({"kind": "pop", "sprite": sprite, "x": x, "y": y, "s0": s0, "s1": s1, "t": -delay, "dur": dur, "spin": spin, "add": add})


## The toy plane with a spinning propeller; it faces left unless flipped.
func plane(p: Paint, x: float, y: float, w: float, a: float, rot: float, flip: bool, spin: float, now: float) -> void:
	var old := p.xf
	p.push_xf(old * Transform2D(rot, Vector2(-1.0 if flip else 1.0, 1.0), 0.0, Vector2(x, y)))
	p.spr("p_plane", 0, 0, w, a)
	p.push_xf(p.xf * Transform2D(0.0, Vector2(0.34, 1.0), 0.0, Vector2(-w * 0.35, -w * 0.045)) * Transform2D(now * spin, Vector2.ZERO))
	p.spr("p_prop", 0, 0, w * 0.5, a)
	p.push_xf(old)


func beam(x0: float, y0: float, x1: float, y1: float, delay: float, dur: float) -> void:
	fx.append({"kind": "beam", "x0": x0, "y0": y0, "x1": x1, "y1": y1, "t": -delay, "dur": dur})


func flight(sprite: String, x0: float, y0: float, x1: float, y1: float, dur: float, size: float, carry: String) -> void:
	fx.append({"kind": "flight", "sprite": sprite, "x0": x0, "y0": y0, "x1": x1, "y1": y1, "t": 0.0, "dur": dur, "size": size, "carry": carry})


func fly(sprite: String, x0: float, y0: float, x1: float, y1: float, size: float, dur: float, delay: float, on_arrive: Callable, size1 := -1.0) -> void:
	flyers.append({"sprite": sprite, "x0": x0, "y0": y0, "x1": x1, "y1": y1, "size": size, "size1": size1 if size1 > 0 else size * 0.8,
		"dur": dur, "t": -delay, "cb": on_arrive, "done": false})


func update(dt: float) -> void:
	for p in parts:
		p.t += dt
		if p.has("drag"):
			p.vx -= p.vx * p.drag * dt
			p.vy -= p.vy * p.drag * 0.4 * dt
		p.vy += p.g * dt
		p.x += p.vx * dt
		p.y += p.vy * dt
		if p.has("vr"):
			p.rot += p.vr * dt
	parts = parts.filter(func(p): return p.t < p.life)
	for f in fx:
		f.t += dt
	fx = fx.filter(func(f): return f.t < f.dur)
	for f in flyers:
		f.t += dt
		if not f.done and f.t >= f.dur:
			f.done = true
			if f.cb.is_valid():
				f.cb.call()
	flyers = flyers.filter(func(f): return not f.done)
	shake = maxf(0.0, shake - dt * 2.5)


static func ease_inout(t: float) -> float:
	return 4.0 * t * t * t if t < 0.5 else 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0


static func ease_out(t: float) -> float:
	return 1.0 - pow(1.0 - t, 3.0)


func draw_fx(p: Paint) -> void:
	for f in fx:
		if f.t < 0.0:
			continue
		var k := clampf(f.t / f.dur, 0.0, 1.0)
		match f.kind:
			"ring":
				var r := lerpf(f.r0, f.r1, ease_out(k))
				p.ring(f.x, f.y, r, Color(f.color, 1.0 - k), f.width * (1.0 - k) + 1.0)
			"flash":
				p.spr("fx_glow", f.x, f.y, f.r * (1.2 + 2.0 * k), 0.95 * (1.0 - k), 0.0, Color(1, 0.97, 0.8))
			"streak":
				var head: float = minf(f.lenMax, f.t * f.speed)
				var fade: float = clampf((f.t * f.speed - f.lenMax) / (f.speed * 0.25), 0.0, 1.0)
				for dir in [-1.0, 1.0]:
					var hx: float = f.x if f.vertical else f.x + dir * head
					var hy: float = f.y + dir * head if f.vertical else f.y
					var tail: float = maxf(0.0, head - 160.0)
					var tx: float = f.x if f.vertical else f.x + dir * tail
					var ty: float = f.y + dir * tail if f.vertical else f.y
					var clip: Rect2 = f.clip
					hx = clampf(hx, clip.position.x, clip.end.x)
					hy = clampf(hy, clip.position.y, clip.end.y)
					p.ci.draw_line(Vector2(tx, ty), Vector2(hx, hy), Color(1, 0.94, 0.47, 0.45 * (1.0 - fade)), 16.0, true)
					p.ci.draw_line(Vector2(lerpf(tx, hx, 0.5), lerpf(ty, hy, 0.5)), Vector2(hx, hy), Color(1, 1, 1, 1.0 - fade), 6.0, true)
					if fade < 1.0:
						var rot: float = (0.0 if dir < 0 else PI) if f.vertical else dir * PI / 2
						p.spr("p_lem_wave", hx, hy, 74.0, 1.0 - fade, dir * PI / 2 if f.vertical else (PI if dir < 0 else 0.0))
			"swirl":
				var a := sin(k * PI)
				var rot: float = f.t * 11.0
				var R: float = f.r * (1.0 - k * 0.35)
				p.spr("fx_glow", f.x, f.y, R * 2.6, 0.6 * a, 0.0, Color(1, 0.93, 0.88))
				p.spr("p_mix_swirl", f.x, f.y, R * 1.7, 0.9 * a, -rot * 0.5)
				var cols := [Color(1, 0.98, 0.93), Color(1, 0.67, 0.78), Color(1, 0.89, 0.59)]
				for j in 6:
					var a0 := rot + j * PI / 3.0
					var pts := PackedVector2Array()
					for s in 17:
						var q := s / 16.0
						var ang := a0 + q * 2.6
						var rr := R * (1.0 - q * 0.82)
						pts.append(Vector2(f.x + cos(ang) * rr, f.y + sin(ang) * rr))
					p.ci.draw_polyline(pts, Color(cols[j % 3], 0.85 * a), maxf(2.0, f.size * 0.16 * a), true)
				var buzz := sin(f.t * 70.0) * 0.12
				p.spr("p_mix_on", f.x + sin(f.t * 90.0) * 2.0, f.y + cos(f.t * 80.0) * 2.0, f.size * (1.25 + 0.08 * sin(f.t * 40.0)), minf(1.0, (1.0 - k) * 4.0), buzz)
			"pop":
				var sz := lerpf(f.s0, f.s1, ease_out(k))
				p.spr(f.sprite, f.x, f.y, sz, 1.0 if k < 0.5 else (1.0 - k) * 2.0, f.t * f.spin)
			"beam":
				var a := sin(k * PI)
				var bl := Vector2(f.x1 - f.x0, f.y1 - f.y0).length()
				if bl > 1.0:
					var old := p.xf
					p.push_xf(old * Transform2D(atan2(f.y1 - f.y0, f.x1 - f.x0), Vector2(1.0, 30.0 / (bl * 0.77)), 0.0, Vector2((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2)))
					p.spr("p_rainbow", 0, 0, bl, 0.85 * a)
					p.push_xf(old)
				p.ci.draw_line(Vector2(f.x0, f.y0), Vector2(f.x1, f.y1), Color(1, 0.47, 0.86, 0.5 * a), 12.0 * a + 1.0, true)
				p.ci.draw_line(Vector2(f.x0, f.y0), Vector2(f.x1, f.y1), Color(1, 1, 1, 0.9 * a), 5.0 * a + 1.0, true)
			"flight":
				var e := ease_inout(k)
				var x := lerpf(f.x0, f.x1, e)
				var y := lerpf(f.y0, f.y1, e) - sin(k * PI) * 90.0
				var ang := atan2(f.y1 - f.y0 - cos(k * PI) * 280.0, f.x1 - f.x0) * 0.35
				if f.carry != "":
					p.spr(f.carry, x + 6, y + 12, f.size * 0.7)
				var right: bool = f.x1 >= f.x0
				var tilt := atan2(f.y1 - f.y0 - cos(k * PI) * 280.0, absf(f.x1 - f.x0) + 1.0) * 0.35 * (1.0 if right else -1.0)
				plane(p, x, y, f.size * 1.15 * (1.0 + 0.25 * sin(k * PI)), 1.0, tilt, right, 40.0, f.t)
				if randf() < 0.5:
					parts.append({"x": x + (-1.0 if right else 1.0) * f.size * 0.45, "y": y, "vx": 0.0, "vy": -10.0, "g": 0.0, "t": 0.0, "life": 0.45, "size": f.size * (0.22 + randf() * 0.12), "sprite": "p_poof", "rot": randf() * 6.0, "vr": 1.0})


func draw_parts(p: Paint) -> void:
	for q in parts:
		var k: float = q.t / q.life
		var a: float = (1.0 - k) / 0.4 if k > 0.6 else 1.0
		if q.has("sprite"):
			p.spr(q.sprite, q.x, q.y, q.size, a, q.rot)
		elif q.kind == "paper":
			p.ci.draw_set_transform_matrix(p.xf * Transform2D(q.rot, Vector2(1.0, cos(q.rot * 1.7)), 0.0, Vector2(q.x, q.y)))
			p.ci.draw_rect(Rect2(-q.size / 2, -q.size * 0.35, q.size, q.size * 0.7), Color(q.color, a))
			p.ci.draw_set_transform_matrix(p.xf)
		else:
			p.circle(q.x, q.y, q.size * (1.0 - k * 0.5), Color(q.color, a))


func draw_flyers(p: Paint) -> void:
	for f in flyers:
		if f.t < 0.0:
			continue
		var k := clampf(f.t / f.dur, 0.0, 1.0)
		var e := ease_inout(k)
		var x := lerpf(f.x0, f.x1, e) + sin(k * PI) * (-40.0 if f.x1 > f.x0 else 40.0)
		var y := lerpf(f.y0, f.y1, e) - sin(k * PI) * 50.0
		var s := lerpf(f.size, f.size1, e) * (1.0 + 0.25 * sin(k * PI))
		p.spr(f.sprite, x, y, s)
