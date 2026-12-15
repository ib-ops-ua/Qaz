# ============================================================
# MODULE: Drawing helpers (native client)
# FILE: src/paint.gd
#
# PURPOSE:
# Sprites from the shared atlas, text with outlines, rounded panels,
# wood frames, gingham cloth, buttons, pills and badges. Mirrors the
# primitives of web/base.js so both clients look the same.
#
# IMPORTANT:
# Call begin(canvas_item) before drawing from a layer's _draw().
# Hit zones are collected per frame; the last registered zone wins.
# ============================================================
class_name Paint
extends RefCounted

var ci: CanvasItem
var xf := Transform2D.IDENTITY
var atlas: Texture2D
var rects: Dictionary = {}
var slices: Dictionary = {}
var scenes: Dictionary = {}
var fonts: Dictionary = {}
var zones: Array = []
var press: Dictionary = {}
var now := 0.0
var lang := "en-US"
var rtl := false

const TONES := {
	"green": [Color("#9be35d"), Color("#4dbb3f"), Color("#23903a"), Color("#11632a"), Color("#fffde8")],
	"teal": [Color("#6fd8c0"), Color("#22a68e"), Color("#0b7663"), Color("#06524a"), Color("#fffde8")],
	"berry": [Color("#ff9f8a"), Color("#ee5450"), Color("#c8323f"), Color("#8c1e2c"), Color("#fffde8")],
	"light": [Color("#fffbe8"), Color("#ffe8b8"), Color("#ffd690"), Color("#a8641f"), Color("#6b3410")],
	"gold": [Color("#fff38a"), Color("#ffc72c"), Color("#f09a0e"), Color("#a35a06"), Color("#fffde8")],
	"plum": [Color("#e0b4ff"), Color("#a45ae6"), Color("#7a32c2"), Color("#4a137a"), Color("#fffde8")],
	"off": [Color("#eee6d2"), Color("#ddd2b8"), Color("#cbbd9e"), Color("#9a8a68"), Color("#7a6a50")],
}


func load_assets() -> void:
	atlas = load("res://art/sprites.webp")
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://art/sprites.json"))
	rects = meta.rects
	slices = meta.get("slices", {})
	var sc: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://art/scenes.json"))
	for k in sc.keys():
		scenes[k] = load("res://art/scenes/%s.webp" % k)
	for w in ["700", "800", "900"]:
		var f: FontFile = load("res://art/fonts/Nunito-%s.ttf" % w)
		# Nunito covers Latin and Cyrillic; other scripts (Arabic, Devanagari,
		# CJK, Thai, Georgian...) come from the phone's system fonts.
		f.allow_system_fallback = true
		fonts[w] = f


func begin(item: CanvasItem) -> void:
	ci = item
	xf = Transform2D.IDENTITY
	ci.draw_set_transform_matrix(xf)


func push_xf(t: Transform2D) -> void:
	xf = t
	ci.draw_set_transform_matrix(xf)


func reset_xf() -> void:
	xf = Transform2D.IDENTITY
	ci.draw_set_transform_matrix(xf)


# ---------------------------------------------------------------- sprites
func has_sprite(name: String) -> bool:
	return rects.has(name)


func spr(name: String, x: float, y: float, size: float, alpha := 1.0, rot := 0.0, tint := Color.WHITE) -> void:
	if not rects.has(name) or alpha <= 0.0 or absf(size) < 0.01:
		return
	var r: Array = rects[name]
	var w := size
	var h := size * float(r[3]) / float(r[2])
	var src := Rect2(r[0], r[1], r[2], r[3])
	var col := Color(tint.r, tint.g, tint.b, tint.a * alpha)
	if rot != 0.0:
		ci.draw_set_transform_matrix(xf * Transform2D(rot, Vector2(x, y)))
		ci.draw_texture_rect_region(atlas, Rect2(-w / 2, -h / 2, w, h), src, col)
		ci.draw_set_transform_matrix(xf)
	else:
		ci.draw_texture_rect_region(atlas, Rect2(x - w / 2, y - h / 2, w, h), src, col)


func scene_cover(key: String, x: float, y: float, w: float, h: float, fx := 0.5, fy := 0.5, alpha := 1.0) -> void:
	var tex: Texture2D = scenes[key]
	var tw := float(tex.get_width())
	var th := float(tex.get_height())
	var s := maxf(w / tw, h / th)
	var sw := w / s
	var sh := h / s
	var sx := clampf((tw - sw) * fx, 0.0, tw - sw)
	var sy := clampf((th - sh) * fy, 0.0, th - sh)
	ci.draw_texture_rect_region(tex, Rect2(x, y, w, h), Rect2(sx, sy, sw, sh), Color(1, 1, 1, alpha))


# ---------------------------------------------------------------- text
func font(weight := 800) -> Font:
	return fonts[str(weight)] if fonts.has(str(weight)) else fonts["800"]


func text_width(s: String, size: float, weight := 800) -> float:
	return font(weight).get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, int(size)).x


func text(s, x: float, y: float, size: float, color: Color, align := "center", weight := 800, max_w := 0.0, stroke := Color(0, 0, 0, 0), stroke_w := 0.0) -> void:
	var t := str(s)
	var f := font(weight)
	var fs := int(round(size))
	if max_w > 0.0:
		var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
		if w > max_w:
			fs = maxi(6, int(floor(size * max_w / w)))
	var tw := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	# In right-to-left languages a left-aligned label inside a box is mirrored.
	if rtl and align == "left" and max_w > 0.0:
		x += max_w
		align = "right"
	var px := x
	if align == "center":
		px = x - tw / 2.0
	elif align == "right":
		px = x - tw
	var base := y + (f.get_ascent(fs) - f.get_descent(fs)) / 2.0
	if stroke.a > 0.0:
		ci.draw_string_outline(f, Vector2(px, base), t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, int(maxf(2.0, stroke_w if stroke_w > 0.0 else size * 0.18)), stroke)
	ci.draw_string(f, Vector2(px, base), t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, color)


## Line breaking through the text server (ICU), so Chinese, Japanese and
## Thai break between words even without spaces.
func wrap_lines(s: String, max_w: float, size: float, weight := 700) -> PackedStringArray:
	var lines := PackedStringArray()
	if s == "":
		return lines
	var para_ := TextParagraph.new()
	para_.add_string(s, font(weight), int(round(size)), lang)
	para_.width = max_w
	para_.break_flags = TextServer.BREAK_MANDATORY | TextServer.BREAK_WORD_BOUND
	for k in para_.get_line_count():
		var r := para_.get_line_range(k)
		var line := s.substr(r.x, r.y - r.x).strip_edges()
		if line != "":
			lines.append(line)
	return lines


func para(s: String, x: float, y: float, max_w: float, size: float, color: Color, weight := 700) -> float:
	var lines := wrap_lines(s, max_w, size, weight)
	var lh := size * 1.22
	var top := y - (lines.size() - 1) * lh / 2.0
	for k in lines.size():
		text(lines[k], x, top + k * lh, size, color, "center", weight)
	return lines.size() * lh


# ---------------------------------------------------------------- shapes
func rr(x: float, y: float, w: float, h: float, r: float, fill: Color, border := Color(0, 0, 0, 0), bw := 0.0) -> void:
	if w <= 0.0 or h <= 0.0:
		return
	var sb := StyleBoxFlat.new()
	sb.bg_color = fill
	sb.set_corner_radius_all(int(maxf(0.0, minf(r, minf(w, h) / 2.0))))
	sb.anti_aliasing = true
	sb.anti_aliasing_size = 1.0
	if border.a > 0.0 and bw > 0.0:
		sb.border_color = border
		sb.set_border_width_all(int(ceil(bw)))
	ci.draw_style_box(sb, Rect2(x, y, w, h))


## Rounded rect with a soft vertical light: base colour plus a pale upper band.
func rr_shaded(x: float, y: float, w: float, h: float, r: float, top: Color, mid: Color, bottom: Color, border := Color(0, 0, 0, 0), bw := 0.0) -> void:
	rr(x, y, w, h, r, mid, border, bw)
	rr(x + 1, y + h * 0.55, w - 2, h * 0.45 - 1, r, Color(bottom, 0.65))
	rr(x + 2, y + 2, w - 4, h * 0.42, r, Color(top, 0.55))


func has_spr(name: String) -> bool:
	return rects.has(name)


## Nine-slice: corners keep their shape, edges and middle stretch. k scales the corners.
func nine(name: String, x: float, y: float, w: float, h: float, k := 1.0, alpha := 1.0) -> void:
	if not rects.has(name):
		return
	var r: Array = rects[name]
	var s: Array = slices.get(name, [r[2] * 0.3, r[3] * 0.3, r[2] * 0.3, r[3] * 0.3])
	k = minf(k, minf(w / (s[0] + s[2]), h / (s[1] + s[3])))
	var sx := [float(r[0]), r[0] + s[0], r[0] + r[2] - s[2], float(r[0] + r[2])]
	var sy := [float(r[1]), r[1] + s[1], r[1] + r[3] - s[3], float(r[1] + r[3])]
	var dx := [x, x + s[0] * k, x + w - s[2] * k, x + w]
	var dy := [y, y + s[1] * k, y + h - s[3] * k, y + h]
	var col := Color(1, 1, 1, alpha)
	for i in 3:
		for j in 3:
			var src := Rect2(sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j])
			var dst := Rect2(dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j])
			if src.size.x > 0 and src.size.y > 0 and dst.size.x > 0 and dst.size.y > 0:
				ci.draw_texture_rect_region(atlas, dst, src, col)


## Three-slice: end caps keep their shape at height h, the middle stretches.
func three(name: String, x: float, y: float, w: float, h: float, cap_k := 0.5, cap_r := -1.0) -> void:
	if not rects.has(name):
		return
	var r: Array = rects[name]
	var k := h / float(r[3])
	var cl := minf(r[3] * cap_k, r[2] / 2.0 - 1.0)
	var cr := minf(r[3] * (cap_k if cap_r < 0.0 else cap_r), r[2] / 2.0 - 1.0)
	var dl := minf(cl * k, w / 2.0)
	var dr := minf(cr * k, w / 2.0)
	ci.draw_texture_rect_region(atlas, Rect2(x, y, dl, h), Rect2(r[0], r[1], cl, r[3]))
	ci.draw_texture_rect_region(atlas, Rect2(x + dl, y, w - dl - dr, h), Rect2(r[0] + cl, r[1], r[2] - cl - cr, r[3]))
	ci.draw_texture_rect_region(atlas, Rect2(x + w - dr, y, dr, h), Rect2(r[0] + r[2] - cr, r[1], cr, r[3]))


## Plates inside windows and progress bars, from the owner's kit.
func plate(x: float, y: float, w: float, h: float, st := "") -> void:
	var names := {"hi": "ui_plate_hi", "ok": "ui_plate_ok", "off": "ui_plate_off"}
	nine(names.get(st, "ui_plate"), x, y, w, h, 0.36)


func bar(x: float, y: float, w: float, h: float, frac: float, tone := "green") -> void:
	three("ui_bar", x, y, w, h)
	frac = clampf(frac, 0.0, 1.0)
	if frac <= 0.0 or not rects.has("ui_bar_green"):
		return
	# Draw the fill three-slice with its right end cut at the filled width.
	var name := "ui_bar_gold" if tone == "gold" else "ui_bar_green"
	var r: Array = rects[name]
	var k := h / float(r[3])
	var cap := minf(r[3] * 0.5, r[2] / 2.0 - 1.0)
	var dc := minf(cap * k, w / 2.0)
	var fw := maxf(h, w * frac)
	var segs := [[x, dc, r[0], cap], [x + dc, w - 2 * dc, r[0] + cap, r[2] - 2 * cap], [x + w - dc, dc, r[0] + r[2] - cap, cap]]
	for sg in segs:
		var sx: float = sg[0]
		var sw: float = sg[1]
		var vis := clampf(x + fw - sx, 0.0, sw)
		if vis <= 0.0:
			continue
		var srcw: float = sg[3] * vis / sw
		ci.draw_texture_rect_region(atlas, Rect2(sx, y, vis, h), Rect2(sg[2], r[1], srcw, r[3]))


const DIGITS := "0123456789+-x/:%"


## Numbers drawn with the owner's cartoon digits; tone "c" cream or "g" gold.
func num(value, x: float, y: float, h: float, tone := "c", align := "center") -> bool:
	var s := str(value).replace("×", "x").replace("−", "-")
	var idx: Array = []
	for ch in s:
		var i := DIGITS.find(ch)
		if i < 0 or not rects.has("d%s_%d" % [tone, i]):
			return false
		idx.append(i)
	var ws: Array = []
	var total := 0.0
	var gap := -h * 0.06
	for i in idx:
		var r: Array = rects["d%s_%d" % [tone, i]]
		ws.append(r[2] * h / 52.0)
		total += r[2] * h / 52.0
	total += gap * (idx.size() - 1)
	var cx := x if align == "left" else (x - total if align == "right" else x - total / 2)
	for n in idx.size():
		var r: Array = rects["d%s_%d" % [tone, idx[n]]]
		var dh: float = r[3] * h / 52.0
		ci.draw_texture_rect_region(atlas, Rect2(cx, y - dh / 2, ws[n], dh), Rect2(r[0], r[1], r[2], r[3]))
		cx += ws[n] + gap
	return true


const BTN_ART := {"green": "ui_btn_green", "gold": "ui_btn_yellow", "berry": "ui_btn_red", "plum": "ui_btn_purple", "off": "ui_btn_gray", "teal": "ui_btn_blue", "light": "ui_plate"}


func wood(x: float, y: float, w: float, h: float, r: float) -> void:
	rr(x, y + 4, w, h, r, Color("#6b3410"))
	rr_shaded(x, y, w, h, r, Color("#f2b066"), Color("#c97a30"), Color("#a85d1f"), Color("#7a3d12"), 1.5)
	var sb := StyleBoxFlat.new()
	sb.draw_center = false
	sb.border_color = Color(1, 0.88, 0.63, 0.75)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(int(maxf(0.0, r - 2)))
	sb.anti_aliasing = true
	ci.draw_style_box(sb, Rect2(x + 2, y + 2, w - 4, h - 4))


func paper(x: float, y: float, w: float, h: float, r: float) -> void:
	rr(x, y, w, h, r, Color("#fff4dc"))
	rr(x + 2, y + 2, w - 4, h * 0.5, r, Color(1, 1, 1, 0.45))


func gingham(x: float, y: float, w: float, h: float, size: float) -> void:
	ci.draw_rect(Rect2(x, y, w, h), Color("#fff6e4"))
	var c := Color(0.84, 0.23, 0.2, 0.42)
	var k := 0.0
	while k < w:
		ci.draw_rect(Rect2(x + k, y, minf(size, w - k), h), c)
		k += size * 2.0
	k = 0.0
	while k < h:
		ci.draw_rect(Rect2(x, y + k, w, minf(size, h - k)), c)
		k += size * 2.0


func circle(x: float, y: float, r: float, col: Color) -> void:
	if r > 0.0:
		ci.draw_circle(Vector2(x, y), r, col)


func ring(x: float, y: float, r: float, col: Color, width: float) -> void:
	if r > 0.0:
		ci.draw_arc(Vector2(x, y), r, 0.0, TAU, 48, col, width, true)


func poly(points: PackedVector2Array, col: Color) -> void:
	ci.draw_colored_polygon(points, col)


# ---------------------------------------------------------------- widgets
var zone_xf := Transform2D.IDENTITY


func zone(id: String, x: float, y: float, w: float, h: float, fn: Callable, opts := {}) -> void:
	if zone_xf != Transform2D.IDENTITY:
		var p0: Vector2 = zone_xf * Vector2(x, y)
		w *= zone_xf.x.x
		h *= zone_xf.y.y
		x = p0.x
		y = p0.y
	zones.append({"id": id, "x": x, "y": y, "w": w, "h": h, "fn": fn, "opts": opts})


func pressed(id: String) -> bool:
	return not press.is_empty() and press.id == id and press.inside


func button(id: String, label: String, x: float, y: float, w: float, h: float, fn: Callable, tone := "green", o := {}) -> void:
	var c: Array = TONES[tone]
	var pulse: float = 1.0 + sin(now * 5.0) * 0.035 if o.get("pulse", false) else 1.0
	if pulse != 1.0:
		push_xf(xf * Transform2D(0.0, Vector2(pulse, pulse), 0.0, Vector2(x + w / 2, y + h / 2) * (1.0 - pulse)))
	var dy := 3.0 if pressed(id) else 0.0
	var r := minf(h * 0.42, 22.0)
	var art: String = BTN_ART.get(tone, "")
	if art != "" and rects.has(art):
		if tone == "light":
			nine(art, x, y + dy, w, h + 4, 0.4)
		else:
			three(art, x - 3, y + dy - 2, w + 6, h + 9)
	else:
		rr(x, y + 5, w, h, r, c[3])
		rr_shaded(x, y + dy, w, h, r, c[0], c[1], c[2], Color(1, 0.94, 0.75, 0.9), 2.0)
		rr(x + w * 0.08, y + dy + 3, w * 0.84, h * 0.3, r * 0.7, Color(1, 1, 1, 0.25))
	var tx := x + w / 2
	if o.has("icon"):
		var isz: float = o.get("iconSize", h * 0.62)
		if label != "":
			spr(o.icon, x + h * 0.48, y + dy + h / 2, isz)
			tx = x + h * 0.48 + (w - h * 0.48) / 2 + isz * 0.1
		else:
			spr(o.icon, x + w / 2, y + dy + h / 2, isz)
	if label != "":
		var stroke: Color = Color(0, 0, 0, 0) if tone == "light" or tone == "off" else c[3]
		text(label, tx, y + dy + h * 0.5, o.get("size", minf(h * 0.42, 26.0)), c[4], "center", 900, w - (h * 0.95 if o.has("icon") else 18.0) - 8.0, stroke, 3.5)
	if pulse != 1.0:
		reset_xf()
	if fn.is_valid() and tone != "off":
		zone(id, x, y, w, h + 5, fn, o)


func round_button(id: String, x: float, y: float, d: float, icon: String, fn: Callable, o := {}) -> void:
	var dy := 2.0 if pressed(id) else 0.0
	if rects.has("ui_rb_green") and not o.get("active", false):
		spr("ui_rb_green", x, y + dy + d * 0.02, d * 1.08, 0.6 if o.get("disabled", false) else 1.0)
		if icon != "":
			spr(icon, x, y + dy, d * float(o.get("iconScale", 0.7)) * 0.9, 0.55 if o.get("disabled", false) else 1.0)
		if fn.is_valid():
			zone(id, x - d / 2, y - d / 2, d, d + 4, fn, o)
		return
	circle(x, y + 4, d / 2, Color(o.get("dark", "#0b5246")))
	var cols: Array
	if o.get("active", false):
		cols = [Color("#fff59a"), Color("#ffc93a"), Color("#ef9612")]
	elif o.get("disabled", false):
		cols = [Color("#c9d6cf"), Color("#9db3a9"), Color("#7d958a")]
	else:
		cols = [Color("#a8ecc8"), Color("#3fbf95"), Color("#11806a")]
	circle(x, y + dy, d / 2, cols[1])
	circle(x, y + dy + d * 0.08, d * 0.42, cols[2].lerp(cols[1], 0.4))
	circle(x, y + dy - d * 0.06, d * 0.4, cols[1])
	ci.draw_arc(Vector2(x, y + dy), d / 2, 0, TAU, 48, Color("#fff3c4"), 2.2, true)
	spr("fx_glow", x - d * 0.08, y + dy - d * 0.2, d * 0.6, 0.35)
	if icon != "":
		spr(icon, x, y + dy, d * float(o.get("iconScale", 0.7)), 0.55 if o.get("disabled", false) else 1.0)
	if fn.is_valid():
		zone(id, x - d / 2, y - d / 2, d, d + 4, fn, o)


func badge(x: float, y: float, r: float, label, fill := Color("#ffd84a")) -> void:
	circle(x, y, r + 1.5, Color("#7a3d12"))
	circle(x, y, r, fill)
	text(label, x, y + 0.5, r * 1.25, Color("#5a2a08"), "center", 900, r * 1.7)


func pill(id: String, x: float, y: float, w: float, h: float, icon: String, value, fn: Callable, plus := false) -> void:
	var counters := {"life": "ui_count_life", "i_inf": "ui_count_life", "coin": "ui_count_coin", "star": "ui_count_star"}
	var art: String = counters.get(icon, "")
	if art != "" and rects.has(art):
		var hh := h * 1.3
		three(art, x - h * 0.12, y + h / 2 - hh / 2, w + h * 0.12, hh, 1.1, 0.5)
		if icon == "i_inf":
			spr("i_inf", x + h * 0.32, y + h / 2, h * 1.0)
	else:
		rr(x, y + 3, w, h, h / 2, Color(0.24, 0.1, 0.02, 0.45))
		rr_shaded(x, y, w, h, h / 2, Color("#fffaf0"), Color("#fff2d6"), Color("#ffe3b0"), Color("#a2601f"), 2.0)
		spr(icon, x + h * 0.32, y + h / 2, h * 1.05)
	var lx := h * 1.15 if art != "" and rects.has(art) else h * 0.6
	text(value, x + lx + (w - lx - (h * 0.8 if plus else 0.0)) / 2, y + h / 2 + 1, h * 0.5, Color("#5a2a08"), "center", 900, w - lx - h * (0.9 if plus else 0.3))
	if plus:
		spr("plus", x + w - h * 0.42, y + h / 2, h * 0.78)
	if fn.is_valid():
		zone(id, x, y, w, h, fn)
