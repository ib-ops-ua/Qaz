# ============================================================
# PROJECT: Смачний пікнік · Під ліщиною
# MODULE: Match-3 rules (native client)
# FILE: src/engine.gd
#
# PURPOSE:
# Pure board rules: matching, bonuses, combos, obstacles, goals,
# gravity and shuffles. No drawing, no timers, no storage.
#
# IMPORTANT:
# Line-by-line port of web/engine.js. Both consume the random
# generator in the same order; tests/parity.gd replays fixtures
# recorded by tests/parity.js and compares board digests.
# Any rule change must be made in both files.
# ============================================================
class_name M3
extends RefCounted

const EMPTY := -1
const LH := 10
const LV := 11
const MIX := 12
const PLANE := 13
const JELLY := 14
const SUPER := 15
const JAR := 20
const SHELL := 21
const SAMOVAR := 24
const G_JAR := 20
const G_BASKET := 30
const G_CREAM := 31
const G_CARAMEL := 32
const G_SHELL := 33
const G_HONEY := 34
const G_BOIL := 35
const HIT := 1
const C_LL := 100
const C_LM := 101
const C_MM := 102
const C_PP := 103
const C_PL := 104
const C_PM := 105
const C_JL := 107
const C_JM := 108
const C_JP := 109
const C_JJ := 110

const T_LINE := 0.045
const T_RING := 0.05
const T_CHAIN := 0.06
const T_FLY := 0.5
const T_BEAM := 0.035
const T_CHARGE := 0.3

const CH_FRUIT := {"s": 0, "u": 1, "l": 2, "m": 3, "c": 4}
const CH_POWER := {"H": LH, "V": LV, "X": MIX, "P": PLANE, "Y": JELLY, "Z": SUPER}
const CH_SHELL := {"o": 1, "O": 2, "Q": 3}


static func is_fruit(v: int) -> bool:
	return v >= 0 and v <= 4


static func is_power(v: int) -> bool:
	return v >= 10 and v <= 15


static func is_shell(v: int) -> bool:
	return v >= SHELL and v <= SHELL + 2


static func movable(v: int) -> bool:
	return is_fruit(v) or is_power(v)


## xorshift32 with explicit 32-bit masks; matches the JS sequence.
static func rng_next(st: Dictionary) -> int:
	var x: int = st.seed
	x ^= (x << 13) & 0xFFFFFFFF
	x ^= x >> 17
	x ^= (x << 5) & 0xFFFFFFFF
	st.seed = x
	return x


static func rng_int(st: Dictionary, n: int) -> int:
	return rng_next(st) % n


# ---------------------------------------------------------------- creation
static func create(level: Dictionary, seed: int) -> Dictionary:
	var grid: Array = level.grid
	var h := grid.size()
	var w := 0
	for row in grid:
		w = maxi(w, String(row).length())
	var n := w * h
	var s := seed & 0xFFFFFFFF
	if s == 0:
		s = 0x9E3779B9
	var st := {
		"w": w, "h": h, "n": n, "seed": s, "nextId": 1,
		"colors": int(level.get("colors", 5)), "moves": int(level.moves),
		"exists": [], "item": [], "ids": [], "basket": [], "cream": [], "moved": [],
		"caramel": [], "honey": [], "charge": [],
		"goals": [], "jarQueue": int(level.get("jars", 0)), "jarMax": int(level.get("jarMax", 1)), "used": 0, "honeyCut": 0,
	}
	var random: Array = []
	for i in n:
		st.exists.append(0)
		st.item.append(EMPTY)
		st.ids.append(0)
		st.basket.append(0)
		st.cream.append(0)
		st.moved.append(0)
		st.caramel.append(0)
		st.honey.append(0)
		st.charge.append(0)
	for y in h:
		var row: String = grid[y]
		for x in w:
			var i := y * w + x
			var ch := row[x] if x < row.length() else "#"
			if ch == "#" or ch == " ":
				continue
			st.exists[i] = 1
			if ch == ".":
				random.append(i)
			elif ch == "b":
				st.basket[i] = 1
			elif ch == "B":
				st.basket[i] = 2
			elif ch == "J":
				st.item[i] = JAR
			elif ch == "i" or ch == "I":
				st.caramel[i] = 1 if ch == "i" else 2
				random.append(i)
			elif CH_SHELL.has(ch):
				st.item[i] = SHELL + int(CH_SHELL[ch]) - 1
			elif ch == "T":
				st.item[i] = SAMOVAR
			elif CH_FRUIT.has(ch):
				st.item[i] = CH_FRUIT[ch]
			elif CH_POWER.has(ch):
				st.item[i] = CH_POWER[ch]
	if level.has("cream") and level.cream != null:
		var cream: Array = level.cream
		for y in h:
			var cr: String = cream[y] if y < cream.size() else ""
			for x in w:
				var c2 := cr[x] if x < cr.length() else "."
				var i := y * w + x
				if st.exists[i] and (c2 == "1" or c2 == "2"):
					st.cream[i] = 1 if c2 == "1" else 2
	if level.has("honey") and level.honey != null:
		var honey: Array = level.honey
		for y in h:
			var hr: String = honey[y] if y < honey.size() else ""
			for x in w:
				var i := y * w + x
				if st.exists[i] and x < hr.length() and hr[x] == "1":
					st.honey[i] = 1
	for k in random.size():
		_fill_cell(st, random[k])
	if not level.get("fixed", false):
		var tries := 0
		while not has_move(st) and tries < 30:
			_reroll(st, random)
			tries += 1
	for i in n:
		if st.item[i] != EMPTY:
			st.ids[i] = st.nextId
			st.nextId += 1
	for g in level.goals:
		var t := int(g.t)
		var cnt := int(g.get("n", 0))
		if t == G_BASKET:
			cnt = 0
			for i in n:
				if st.basket[i] > 0:
					cnt += 1
		if t == G_CREAM:
			cnt = 0
			for i in n:
				cnt += st.cream[i]
		if t == G_JAR:
			cnt = st.jarQueue
			for i in n:
				if st.item[i] == JAR:
					cnt += 1
		if t == G_CARAMEL:
			cnt = 0
			for i in n:
				cnt += st.caramel[i]
		if t == G_SHELL:
			cnt = 0
			for i in n:
				if is_shell(st.item[i]):
					cnt += 1
		if t == G_HONEY:
			cnt = 0
			for i in n:
				cnt += st.honey[i]
		st.goals.append({"t": t, "n": cnt, "total": cnt})
	return st


static func _fill_cell(st: Dictionary, i: int) -> void:
	var r := rng_int(st, st.colors)
	for k in st.colors:
		st.item[i] = (r + k) % st.colors
		if not match_at(st, i):
			return
	st.item[i] = r


static func _reroll(st: Dictionary, cells: Array) -> void:
	for c in cells:
		st.item[c] = EMPTY
	for c in cells:
		_fill_cell(st, c)


static func at(st: Dictionary, x: int, y: int) -> int:
	if x < 0 or y < 0 or x >= st.w or y >= st.h:
		return EMPTY
	var i: int = y * st.w + x
	return st.item[i] if st.exists[i] else EMPTY


static func match_at(st: Dictionary, i: int) -> bool:
	var v: int = st.item[i]
	if not is_fruit(v):
		return false
	var x: int = i % st.w
	var y: int = (i - x) / st.w
	var a := 0
	while at(st, x - a - 1, y) == v:
		a += 1
	var b := 0
	while at(st, x + b + 1, y) == v:
		b += 1
	if a + b + 1 >= 3:
		return true
	a = 0
	while at(st, x, y - a - 1) == v:
		a += 1
	b = 0
	while at(st, x, y + b + 1) == v:
		b += 1
	if a + b + 1 >= 3:
		return true
	for dx in [-1, 0]:
		for dy in [-1, 0]:
			if at(st, x + dx, y + dy) == v and at(st, x + dx + 1, y + dy) == v \
					and at(st, x + dx, y + dy + 1) == v and at(st, x + dx + 1, y + dy + 1) == v:
				return true
	return false


# ---------------------------------------------------------------- groups
static func _find(parent: Array, a: int) -> int:
	while parent[a] != a:
		parent[a] = parent[parent[a]]
		a = parent[a]
	return a


static func _join(parent: Array, a: int, b: int) -> void:
	if parent[a] < 0:
		parent[a] = a
	if parent[b] < 0:
		parent[b] = b
	var ra := _find(parent, a)
	var rb := _find(parent, b)
	if ra != rb:
		if ra < rb:
			parent[rb] = ra
		else:
			parent[ra] = rb


static func find_groups(st: Dictionary) -> Array:
	var w: int = st.w
	var h: int = st.h
	var n: int = st.n
	var parent: Array = []
	var in_h: Array = []
	var in_v: Array = []
	var sq: Array = []
	var len_h: Array = []
	var len_v: Array = []
	for i in n:
		parent.append(-1)
		in_h.append(0)
		in_v.append(0)
		sq.append(0)
		len_h.append(0)
		len_v.append(0)
	var any := false
	for y in h:
		var x := 0
		while x < w:
			var v := at(st, x, y)
			var e := x + 1
			while e < w and at(st, e, y) == v:
				e += 1
			if is_fruit(v) and e - x >= 3:
				any = true
				for k in range(x, e):
					var i := y * w + k
					in_h[i] = 1
					len_h[i] = e - x
					if k > x:
						_join(parent, i - 1, i)
			x = e
	for x in w:
		var y := 0
		while y < h:
			var v2 := at(st, x, y)
			var e2 := y + 1
			while e2 < h and at(st, x, e2) == v2:
				e2 += 1
			if is_fruit(v2) and e2 - y >= 3:
				any = true
				for k in range(y, e2):
					var i := k * w + x
					in_v[i] = 1
					len_v[i] = e2 - y
					if k > y:
						_join(parent, i - w, i)
			y = e2
	for y in h - 1:
		for x in w - 1:
			var q := at(st, x, y)
			if is_fruit(q) and at(st, x + 1, y) == q and at(st, x, y + 1) == q and at(st, x + 1, y + 1) == q:
				any = true
				var i := y * w + x
				sq[i] = 1
				sq[i + 1] = 1
				sq[i + w] = 1
				sq[i + w + 1] = 1
				_join(parent, i, i + 1)
				_join(parent, i, i + w)
				_join(parent, i, i + w + 1)
	var groups: Array = []
	if not any:
		return groups
	var slot: Array = []
	slot.resize(n)
	slot.fill(-1)
	for i in n:
		if parent[i] < 0:
			continue
		var r := _find(parent, i)
		if slot[r] < 0:
			slot[r] = groups.size()
			groups.append({"cells": [], "color": st.item[i], "maxH": 0, "maxV": 0, "cross": -1, "square": false, "power": EMPTY})
		var g: Dictionary = groups[slot[r]]
		g.cells.append(i)
		if len_h[i] > g.maxH:
			g.maxH = len_h[i]
		if len_v[i] > g.maxV:
			g.maxV = len_v[i]
		if in_h[i] and in_v[i] and g.cross < 0:
			g.cross = i
		if sq[i]:
			g.square = true
	for g in groups:
		var longest: int = maxi(g.maxH, g.maxV)
		if longest >= 5:
			g.power = JELLY
		elif g.cross >= 0:
			g.power = MIX
		elif longest == 4:
			g.power = LH if g.maxH == 4 else LV
		elif g.square:
			g.power = PLANE
	return groups


# ---------------------------------------------------------------- waves
static func _new_wave(st: Dictionary) -> Dictionary:
	var fresh: Array = []
	fresh.resize(st.n)
	fresh.fill(0)
	return {"st": st, "ev": [], "queue": [], "seq": 0, "fresh": fresh, "end": 0.0, "targets": []}


static func _push(ctx: Dictionary, e: Dictionary) -> void:
	ctx.ev.append(e)
	if e.d > ctx.end:
		ctx.end = e.d


static func _goal_hit(ctx: Dictionary, code: int, i: int, d: float) -> void:
	var gs: Array = ctx.st.goals
	for k in gs.size():
		if gs[k].t == code and gs[k].n > 0:
			gs[k].n -= 1
			_push(ctx, {"e": "goal", "g": k, "i": i, "v": code, "d": d})
			return


static func _remove_item(ctx: Dictionary, i: int, d: float, how: String, to: int) -> void:
	var st: Dictionary = ctx.st
	_push(ctx, {"e": how, "i": i, "id": st.ids[i], "v": st.item[i], "d": d, "to": to})
	st.item[i] = EMPTY
	st.ids[i] = 0


static func _cream_hit(ctx: Dictionary, i: int, d: float) -> void:
	var st: Dictionary = ctx.st
	if st.cream[i] > 0:
		st.cream[i] -= 1
		_push(ctx, {"e": "cream", "i": i, "hp": st.cream[i], "d": d})
		_goal_hit(ctx, G_CREAM, i, d)


static func _basket_hit(ctx: Dictionary, i: int, d: float) -> void:
	var st: Dictionary = ctx.st
	st.basket[i] -= 1
	_push(ctx, {"e": "basket", "i": i, "hp": st.basket[i], "d": d})
	if st.basket[i] == 0:
		_goal_hit(ctx, G_BASKET, i, d)


static func _caramel_hit(ctx: Dictionary, i: int, d: float) -> void:
	var st: Dictionary = ctx.st
	st.caramel[i] -= 1
	_push(ctx, {"e": "caramel", "i": i, "hp": st.caramel[i], "d": d})
	_goal_hit(ctx, G_CARAMEL, i, d)


static func _honey_hit(ctx: Dictionary, i: int, d: float) -> void:
	var st: Dictionary = ctx.st
	if st.honey[i] > 0:
		st.honey[i] = 0
		st.honeyCut = 1
		_push(ctx, {"e": "honey", "i": i, "hp": 0, "d": d})
		_goal_hit(ctx, G_HONEY, i, d)


static func _shell_hit(ctx: Dictionary, i: int, d: float) -> void:
	var st: Dictionary = ctx.st
	var v: int = st.item[i]
	if v == SHELL:
		_push(ctx, {"e": "shell", "i": i, "hp": 0, "d": d})
		_remove_item(ctx, i, d, "crack", -1)
		_goal_hit(ctx, G_SHELL, i, d)
	else:
		st.item[i] = v - 1
		_push(ctx, {"e": "shell", "i": i, "id": st.ids[i], "hp": v - SHELL, "d": d})


static func _free_fruit(ctx: Dictionary) -> Array:
	var st: Dictionary = ctx.st
	var cells: Array = []
	for i in st.n:
		if is_fruit(st.item[i]) and st.caramel[i] == 0 and not ctx.fresh[i]:
			cells.append(i)
	return cells


## The samovar boils on its third hit and turns two fruit into bonuses.
static func _charge_hit(ctx: Dictionary, i: int, d: float) -> void:
	var st: Dictionary = ctx.st
	st.charge[i] += 1
	_push(ctx, {"e": "charge", "i": i, "hp": st.charge[i], "d": d})
	if st.charge[i] < 3:
		return
	st.charge[i] = 0
	_push(ctx, {"e": "boil", "i": i, "d": d + 0.1})
	_goal_hit(ctx, G_BOIL, i, d + 0.1)
	for k in 2:
		var cells := _free_fruit(ctx)
		if cells.is_empty():
			break
		var c: int = cells[rng_int(st, cells.size())]
		var v: int = [LH, LV, PLANE][rng_int(st, 3)]
		st.item[c] = v
		st.ids[c] = st.nextId
		st.nextId += 1
		ctx.fresh[c] = 1
		_push(ctx, {"e": "make", "i": c, "id": st.ids[c], "v": v, "d": d + 0.3 + k * 0.12, "from": i})


static func _enqueue(ctx: Dictionary, a: Dictionary) -> void:
	a.seq = ctx.seq
	ctx.seq += 1
	var q: Array = ctx.queue
	var k := q.size()
	while k > 0 and (q[k - 1].d > a.d or (q[k - 1].d == a.d and q[k - 1].seq > a.seq)):
		k -= 1
	q.insert(k, a)


static func _hit(ctx: Dictionary, i: int, d: float) -> void:
	var st: Dictionary = ctx.st
	if i < 0 or i >= st.n or not st.exists[i]:
		return
	if st.basket[i] > 0:
		_basket_hit(ctx, i, d)
		return
	if st.caramel[i] > 0:
		_caramel_hit(ctx, i, d)
		return
	var v: int = st.item[i]
	if v == JAR:
		return
	if v == SAMOVAR:
		_charge_hit(ctx, i, d)
		return
	if is_shell(v):
		_shell_hit(ctx, i, d)
		return
	if v != EMPTY and ctx.fresh[i]:
		return
	if is_fruit(v):
		_remove_item(ctx, i, d, "pop", -1)
		_goal_hit(ctx, v, i, d)
	elif is_power(v):
		_enqueue(ctx, {"k": v, "i": i, "d": d + T_CHAIN, "color": -1, "id": st.ids[i]})
		_remove_item(ctx, i, d, "fire", -1)
	_cream_hit(ctx, i, d)
	_honey_hit(ctx, i, d)


static func _cell_at(st: Dictionary, x: int, y: int) -> int:
	if x < 0 or y < 0 or x >= st.w or y >= st.h:
		return -1
	return y * st.w + x


static func _sweep_line(ctx: Dictionary, x: int, y: int, vertical: bool, d: float) -> void:
	var st: Dictionary = ctx.st
	var length: int = st.h if vertical else st.w
	var p := y if vertical else x
	_push(ctx, {"e": "line", "i": _cell_at(st, clampi(x, 0, st.w - 1), clampi(y, 0, st.h - 1)), "x": x, "y": y, "vert": 1 if vertical else 0, "d": d})
	for k in length:
		var c := _cell_at(st, x, k) if vertical else _cell_at(st, k, y)
		if c >= 0:
			_hit(ctx, c, d + absi(k - p) * T_LINE)


static func _blast(ctx: Dictionary, i: int, r: int, d: float, round_corners: bool) -> void:
	var st: Dictionary = ctx.st
	var x0: int = i % st.w
	var y0: int = (i - x0) / st.w
	_push(ctx, {"e": "blast", "i": i, "r": r, "d": d})
	for dist in r + 1:
		for y in range(y0 - dist, y0 + dist + 1):
			for x in range(x0 - dist, x0 + dist + 1):
				if maxi(absi(x - x0), absi(y - y0)) != dist:
					continue
				if round_corners and absi(x - x0) == r and absi(y - y0) == r:
					continue
				var c := _cell_at(st, x, y)
				if c >= 0:
					_hit(ctx, c, d + dist * T_RING)


static func goal_left(st: Dictionary, code: int) -> bool:
	for g in st.goals:
		if g.t == code and g.n > 0:
			return true
	return false


static func _pick_target(ctx: Dictionary, from: int) -> int:
	var st: Dictionary = ctx.st
	var best := 0
	var list: Array = []
	var fx: int = from % st.w
	var fy: int = (from - fx) / st.w
	var want_b := goal_left(st, G_BASKET)
	var want_c := goal_left(st, G_CREAM)
	var want_j := goal_left(st, G_JAR)
	var want_k := goal_left(st, G_CARAMEL)
	var want_s := goal_left(st, G_SHELL)
	var want_h := goal_left(st, G_HONEY)
	var want_t := goal_left(st, G_BOIL)
	for i in st.n:
		if not st.exists[i] or i == from:
			continue
		var x: int = i % st.w
		var y: int = (i - x) / st.w
		if absi(x - fx) + absi(y - fy) == 1:
			continue
		if ctx.targets.has(i):
			continue
		var v: int = st.item[i]
		var s := 0
		if v == JAR:
			continue
		if st.basket[i] > 0:
			s = 50 if want_b else 5
		elif is_shell(v):
			s = 50 if want_s else 5
		elif v == SAMOVAR:
			s = 35 if want_t else 0
		else:
			if st.caramel[i] > 0 and want_k:
				s = 45
			if st.cream[i] > 0 and want_c and s < 40:
				s = 40
			if st.honey[i] > 0 and want_h and s < 40:
				s = 40
			if want_j and s < 30:
				var yy := y - 1
				while yy >= 0:
					var up: int = yy * st.w + x
					if st.exists[up] and st.item[up] == JAR:
						s = 30
						break
					yy -= 1
			if is_fruit(v) and goal_left(st, v) and s < 20:
				s = 20
			if s == 0 and movable(v):
				s = 1
		if s == 0:
			continue
		if s > best:
			best = s
			list = [i]
		elif s == best:
			list.append(i)
	if list.is_empty():
		return -1
	var t: int = list[rng_int(st, list.size())]
	ctx.targets.append(t)
	return t


static func most_common(st: Dictionary) -> int:
	return most_common_but(st, -1)


static func most_common_but(st: Dictionary, skip: int) -> int:
	var cnt := [0, 0, 0, 0, 0]
	var best := -1
	for i in st.n:
		if is_fruit(st.item[i]):
			cnt[st.item[i]] += 1
	for c in 5:
		if c != skip and (best < 0 or cnt[c] > cnt[best]):
			best = c
	return best


static func _fly_plane(ctx: Dictionary, i: int, d: float, carry: int) -> void:
	var st: Dictionary = ctx.st
	var x: int = i % st.w
	var y: int = (i - x) / st.w
	var nb := [_cell_at(st, x, y - 1), _cell_at(st, x - 1, y), _cell_at(st, x + 1, y), _cell_at(st, x, y + 1)]
	for k in 4:
		if nb[k] < 0:
			continue
		if (k == 1 or k == 2) and nb[k] / st.w != y:
			continue
		_hit(ctx, nb[k], d)
	var t := _pick_target(ctx, i)
	if t < 0:
		return
	_push(ctx, {"e": "fly", "i": i, "to": t, "carry": carry, "d": d})
	if carry == EMPTY:
		_enqueue(ctx, {"k": HIT, "i": t, "d": d + T_FLY, "color": -1})
	else:
		_enqueue(ctx, {"k": carry, "i": t, "d": d + T_FLY, "color": -1})


static func _morph_and_fire(ctx: Dictionary, i: int, d: float, kind: int) -> void:
	var st: Dictionary = ctx.st
	var color := most_common(st)
	var list: Array = []
	for k in st.n:
		if st.item[k] == color and not ctx.fresh[k] and st.caramel[k] == 0:
			list.append(k)
	_push(ctx, {"e": "beam", "i": i, "list": list, "d": d})
	for k in list.size():
		var c: int = list[k]
		var v := kind
		if kind == LH:
			v = LH if rng_int(st, 2) == 0 else LV
		st.item[c] = v
		st.ids[c] = st.nextId
		st.nextId += 1
		_push(ctx, {"e": "make", "i": c, "id": st.ids[c], "v": v, "d": d + T_CHARGE + k * T_BEAM})
	for k in list.size():
		var cc: int = list[k]
		var at_d := d + T_CHARGE + list.size() * T_BEAM + 0.25 + k * 0.08
		_enqueue(ctx, {"k": st.item[cc], "i": cc, "d": at_d, "color": -1, "id": st.ids[cc]})
		_remove_item(ctx, cc, at_d, "fire", -1)


static func _activate(ctx: Dictionary, a: Dictionary) -> void:
	var st: Dictionary = ctx.st
	var i: int = a.i
	var d: float = a.d
	var x: int = i % st.w
	var y: int = (i - x) / st.w
	match int(a.k):
		HIT:
			_hit(ctx, i, d)
		LH:
			_sweep_line(ctx, x, y, false, d)
		LV:
			_sweep_line(ctx, x, y, true, d)
		MIX:
			_blast(ctx, i, 2, d, true)
		PLANE:
			_fly_plane(ctx, i, d, EMPTY)
		JELLY:
			var color: int = a.color if a.color >= 0 else most_common(st)
			var list: Array = []
			for k in st.n:
				if st.item[k] == color and not ctx.fresh[k]:
					list.append(k)
			_push(ctx, {"e": "beam", "i": i, "list": list, "d": d})
			for k in list.size():
				_hit(ctx, list[k], d + T_CHARGE + k * T_BEAM)
		SUPER:
			var c1: int = a.color if a.color >= 0 else most_common(st)
			var c2 := most_common_but(st, c1)
			var both: Array = []
			for k in st.n:
				if (st.item[k] == c1 or st.item[k] == c2) and not ctx.fresh[k]:
					both.append(k)
			_push(ctx, {"e": "beam", "i": i, "list": both, "d": d, "gold": 1})
			for k in both.size():
				_hit(ctx, both[k], d + T_CHARGE + k * T_BEAM * 0.6)
		C_LL:
			_sweep_line(ctx, x, y, false, d)
			_sweep_line(ctx, x, y, true, d)
		C_LM:
			for k in range(-1, 2):
				_sweep_line(ctx, x, y + k, false, d)
				_sweep_line(ctx, x + k, y, true, d)
		C_MM:
			_blast(ctx, i, 3, d, false)
		C_PP:
			_hit(ctx, i, d)
			for k in 3:
				_fly_plane(ctx, i, d + k * 0.06, EMPTY)
		C_PL:
			_fly_plane(ctx, i, d, int(a.carry))
		C_PM:
			_fly_plane(ctx, i, d, MIX)
		C_JL:
			_morph_and_fire(ctx, i, d, LH)
		C_JM:
			_morph_and_fire(ctx, i, d, MIX)
		C_JP:
			_morph_and_fire(ctx, i, d, PLANE)
		C_JJ:
			_push(ctx, {"e": "blast", "i": i, "r": maxi(st.w, st.h), "d": d})
			for k in st.n:
				var kx: int = k % st.w
				var ky: int = (k - kx) / st.w
				_hit(ctx, k, d + T_CHARGE + maxi(absi(kx - x), absi(ky - y)) * T_RING)


static func _run_queue(ctx: Dictionary) -> void:
	var guard := 0
	while not ctx.queue.is_empty() and guard < 2000:
		var a: Dictionary = ctx.queue.pop_front()
		_activate(ctx, a)
		guard += 1


static func _clear_groups(ctx: Dictionary, groups: Array, pref: Array) -> void:
	var st: Dictionary = ctx.st
	var w: int = st.w
	for gr in groups:
		var pos := -1
		if gr.power != EMPTY:
			for k in pref.size():
				if pos >= 0:
					break
				if gr.cells.has(pref[k]) and st.caramel[pref[k]] == 0:
					pos = pref[k]
			if pos < 0 and gr.power == MIX and st.caramel[gr.cross] == 0:
				pos = gr.cross
			if pos < 0:
				var best_key := -1
				for c in gr.cells:
					if st.caramel[c] > 0:
						continue
					var cx: int = c % w
					var cy: int = (c - cx) / w
					var key: int = st.moved[c] * 100000 + cy * 100 + (99 - cx)
					if key > best_key:
						best_key = key
						pos = c
		var touched: Array = []
		for c in gr.cells:
			var col: int = st.item[c]
			if st.caramel[c] > 0:
				_caramel_hit(ctx, c, 0.0)
			else:
				_remove_item(ctx, c, 0.0, "merge" if pos >= 0 else "pop", pos)
				_goal_hit(ctx, col, c, 0.0)
				_cream_hit(ctx, c, 0.0)
				_honey_hit(ctx, c, 0.0)
			var x: int = c % w
			var y: int = (c - x) / w
			var nb := [_cell_at(st, x, y - 1), c - 1 if x > 0 else -1, c + 1 if x < w - 1 else -1, _cell_at(st, x, y + 1)]
			for t in nb:
				if t >= 0 and st.exists[t] and (st.basket[t] > 0 or is_shell(st.item[t]) or st.item[t] == SAMOVAR) and not touched.has(t):
					touched.append(t)
		touched.sort()
		for t in touched:
			if st.basket[t] > 0:
				_basket_hit(ctx, t, 0.05)
			elif is_shell(st.item[t]):
				_shell_hit(ctx, t, 0.05)
			elif st.item[t] == SAMOVAR:
				_charge_hit(ctx, t, 0.05)
		if pos >= 0:
			st.item[pos] = gr.power
			st.ids[pos] = st.nextId
			st.nextId += 1
			ctx.fresh[pos] = 1
			_push(ctx, {"e": "make", "i": pos, "id": st.ids[pos], "v": gr.power, "d": 0.12})


# ---------------------------------------------------------------- gravity
# A gap that nothing can reach from above (a basket or a hole sits over
# it) takes an item sliding down from the upper left or right.
static func _fixed_at(st: Dictionary, i: int) -> bool:
	return st.basket[i] > 0 or st.caramel[i] > 0 or st.item[i] == SAMOVAR


# True when no item can fall into the empty cell i from straight above.
static func _blocked_above(st: Dictionary, i: int) -> bool:
	var j: int = i - st.w
	while j >= 0:
		if not st.exists[j] or _fixed_at(st, j):
			return true
		if st.item[j] != EMPTY:
			return false
		j -= st.w
	return false


static func _gravity(st: Dictionary, keep := false) -> Dictionary:
	var w: int = st.w
	var h: int = st.h
	var moves: Array = []
	var spawns: Array = []
	if not keep:
		for i in st.n:
			st.moved[i] = 0
	for x in w:
		var queue: Array = []
		var y := h - 1
		while y >= 0:
			var i := y * w + x
			y -= 1
			if not st.exists[i]:
				continue
			if st.basket[i] > 0 or st.caramel[i] > 0 or st.item[i] == SAMOVAR:
				queue = []
				continue
			if st.item[i] == EMPTY:
				queue.append(i)
				continue
			if not queue.is_empty():
				var to: int = queue.pop_front()
				st.item[to] = st.item[i]
				st.ids[to] = st.ids[i]
				st.item[i] = EMPTY
				st.ids[i] = 0
				st.moved[to] = 1
				moves.append({"id": st.ids[to], "from": i, "to": to})
				queue.append(i)
		for k in queue.size():
			spawns.append({"cell": queue[k], "col": x, "depth": queue.size() - k})
	var jar_slot := -1
	if not spawns.is_empty() and st.jarQueue > 0:
		var on_board := 0
		for i in st.n:
			if st.item[i] == JAR:
				on_board += 1
		if on_board < st.jarMax:
			jar_slot = rng_int(st, spawns.size())
	for k in spawns.size():
		var s: Dictionary = spawns[k]
		var v: int
		if k == jar_slot:
			v = JAR
			st.jarQueue -= 1
		else:
			v = rng_int(st, st.colors)
		st.item[s.cell] = v
		st.ids[s.cell] = st.nextId
		st.nextId += 1
		st.moved[s.cell] = 1
		s.id = st.ids[s.cell]
		s.v = v
	# Diagonal slides, lowest rows first; an item moves at most once per pass.
	var busy := {}
	for m in moves:
		busy[int(m.to)] = 1
	for sp in spawns:
		busy[int(sp.cell)] = 1
	var yy := h - 1
	while yy >= 1:
		for x in w:
			var i := yy * w + x
			if not st.exists[i] or st.item[i] != EMPTY or _fixed_at(st, i) or not _blocked_above(st, i):
				continue
			for side in 2:
				var sx := x - 1 if side == 0 else x + 1
				if sx < 0 or sx >= w:
					continue
				var from := (yy - 1) * w + sx
				if not st.exists[from] or busy.has(from) or _fixed_at(st, from):
					continue
				var fv: int = st.item[from]
				if fv == EMPTY:
					continue
				st.item[i] = fv
				st.ids[i] = st.ids[from]
				st.item[from] = EMPTY
				st.ids[from] = 0
				st.moved[i] = 1
				busy[i] = 1
				moves.append({"id": st.ids[i], "from": from, "to": i})
				break
		yy -= 1
	return {"t": "fall", "moves": moves, "spawns": spawns}


static func _bottom_cell(st: Dictionary, x: int) -> int:
	var y: int = st.h - 1
	while y >= 0:
		var i: int = y * st.w + x
		if st.exists[i]:
			return i
		y -= 1
	return -1


static func _collect_jars(st: Dictionary, steps: Array) -> bool:
	var ctx := _new_wave(st)
	var got := false
	for x in st.w:
		var b := _bottom_cell(st, x)
		if b >= 0 and st.item[b] == JAR:
			_remove_item(ctx, b, 0.0, "exit", -1)
			_goal_hit(ctx, G_JAR, b, 0.0)
			got = true
	if got:
		steps.append({"t": "clear", "ev": ctx.ev, "dur": 0.45})
	return got


static func _settle(st: Dictionary, steps: Array) -> void:
	for guard in 40:
		var f := _gravity(st, guard > 0)
		var any: bool = not f.moves.is_empty() or not f.spawns.is_empty()
		if any:
			steps.append(f)
		if not _collect_jars(st, steps) and not any:
			break


static func _resolve(st: Dictionary, first: Array, pref: Array, steps: Array) -> void:
	for wave in 60:
		var ctx := _new_wave(st)
		var groups := find_groups(st)
		if groups.is_empty() and not (wave == 0 and not first.is_empty()):
			break
		_clear_groups(ctx, groups, pref if wave == 0 else [])
		if wave == 0:
			for a in first:
				_enqueue(ctx, a)
		_run_queue(ctx)
		steps.append({"t": "clear", "ev": ctx.ev, "dur": ctx.end})
		_settle(st, steps)
	if not won(st) and not has_move(st):
		_shuffle(st, steps)


# ---------------------------------------------------------------- moves
static func _neighbors(st: Dictionary, a: int, b: int) -> bool:
	var ax: int = a % st.w
	var ay: int = (a - ax) / st.w
	var bx: int = b % st.w
	var by: int = (b - bx) / st.w
	return absi(ax - bx) + absi(ay - by) == 1


static func can_swap(st: Dictionary, a: int, b: int) -> bool:
	if a < 0 or b < 0 or a >= st.n or b >= st.n or not _neighbors(st, a, b):
		return false
	if not st.exists[a] or not st.exists[b] or st.caramel[a] > 0 or st.caramel[b] > 0:
		return false
	var u: int = st.item[a]
	var v: int = st.item[b]
	if not movable(u) or not movable(v):
		return false
	if is_power(u) or is_power(v):
		return true
	if u == v:
		return false
	st.item[a] = v
	st.item[b] = u
	var ok := match_at(st, a) or match_at(st, b)
	st.item[a] = u
	st.item[b] = v
	return ok


static func _lemonade(v: int) -> bool:
	return v == LH or v == LV


static func combo_kind(u: int, v: int) -> int:
	if u == SUPER:
		u = JELLY
	if v == SUPER:
		v = JELLY
	var lu := _lemonade(u)
	var lv := _lemonade(v)
	if lu and lv:
		return C_LL
	if (lu and v == MIX) or (lv and u == MIX):
		return C_LM
	if u == MIX and v == MIX:
		return C_MM
	if u == PLANE and v == PLANE:
		return C_PP
	if (u == PLANE and lv) or (v == PLANE and lu):
		return C_PL
	if (u == PLANE and v == MIX) or (v == PLANE and u == MIX):
		return C_PM
	if u == JELLY and v == JELLY:
		return C_JJ
	var other := v if u == JELLY else u
	if _lemonade(other):
		return C_JL
	if other == MIX:
		return C_JM
	return C_JP


## Honey creeps to one neighbouring cell after a move that cleared none.
static func _spread_honey(st: Dictionary, steps: Array) -> void:
	if st.honeyCut or not goal_left(st, G_HONEY):
		return
	var cand: Array = []
	var w: int = st.w
	for i in st.n:
		if not st.exists[i] or st.honey[i] or st.cream[i] or st.basket[i] or st.caramel[i] or st.item[i] == SAMOVAR:
			continue
		var x: int = i % w
		var y: int = (i - x) / w
		var nb := [_cell_at(st, x, y - 1), i - 1 if x > 0 else -1, i + 1 if x < w - 1 else -1, _cell_at(st, x, y + 1)]
		for q in nb:
			if q >= 0 and st.honey[q]:
				cand.append(i)
				break
	if cand.is_empty():
		return
	var c: int = cand[rng_int(st, cand.size())]
	st.honey[c] = 1
	for g in st.goals:
		if g.t == G_HONEY:
			g.n += 1
			g.total += 1
			break
	steps.append({"t": "clear", "ev": [{"e": "honey", "i": c, "hp": 1, "spread": 1, "d": 0.0}], "dur": 0.45})


static func swap(st: Dictionary, a: int, b: int) -> Dictionary:
	if st.moves <= 0 or not can_swap(st, a, b):
		return {"ok": false, "steps": []}
	st.used += 1
	st.honeyCut = 0
	var steps: Array = []
	st.moves -= 1
	var u: int = st.item[a]
	var v: int = st.item[b]
	steps.append({"t": "swap", "a": a, "b": b, "ida": st.ids[a], "idb": st.ids[b]})
	st.item[a] = v
	st.item[b] = u
	var tmp: int = st.ids[a]
	st.ids[a] = st.ids[b]
	st.ids[b] = tmp
	var first: Array = []
	if is_power(u) and is_power(v):
		var ctx0 := _new_wave(st)
		var kind := combo_kind(u, v)
		var carry := u if _lemonade(u) else (v if _lemonade(v) else EMPTY)
		_remove_item(ctx0, a, 0.0, "merge", b)
		_remove_item(ctx0, b, 0.12, "fire", -1)
		_push(ctx0, {"e": "combo", "i": b, "k": kind, "d": 0.12})
		steps.append({"t": "clear", "ev": ctx0.ev, "dur": 0.2})
		first.append({"k": kind, "i": b, "d": 0.0, "color": -1, "carry": carry})
	elif is_power(u) or is_power(v):
		var p := b if is_power(u) else a
		var partner := v if is_power(u) else u
		first.append({"k": st.item[p], "i": p, "d": 0.05, "color": partner if (st.item[p] == JELLY or st.item[p] == SUPER) else -1, "id": st.ids[p]})
		var ctx1 := _new_wave(st)
		_remove_item(ctx1, p, 0.0, "fire", -1)
		steps.append({"t": "clear", "ev": ctx1.ev, "dur": 0.05})
	_resolve(st, first, [b, a], steps)
	_spread_honey(st, steps)
	return {"ok": true, "steps": steps}


static func tap(st: Dictionary, i: int) -> Dictionary:
	if st.moves <= 0 or i < 0 or i >= st.n or not st.exists[i] or not is_power(st.item[i]) or st.caramel[i] > 0:
		return {"ok": false, "steps": []}
	st.used += 1
	st.honeyCut = 0
	var steps: Array = []
	st.moves -= 1
	var first: Array = [{"k": st.item[i], "i": i, "d": 0.05, "color": -1, "id": st.ids[i]}]
	var ctx := _new_wave(st)
	_remove_item(ctx, i, 0.0, "fire", -1)
	steps.append({"t": "clear", "ev": ctx.ev, "dur": 0.05})
	_resolve(st, first, [], steps)
	_spread_honey(st, steps)
	return {"ok": true, "steps": steps}


## Tools: 0 spoon, 1 wheel (row), 2 honey (column), 3 whisk (shuffle). No move cost.
static func tool(st: Dictionary, kind: int, i: int) -> Dictionary:
	st.used += 1
	st.honeyCut = 0
	var steps: Array = []
	if kind == 3:
		_shuffle(st, steps)
		return {"ok": true, "steps": steps}
	if i < 0 or i >= st.n or not st.exists[i]:
		return {"ok": false, "steps": []}
	var k := HIT if kind == 0 else (LH if kind == 1 else LV)
	_resolve(st, [{"k": k, "i": i, "d": 0.0, "color": -1}], [], steps)
	return {"ok": true, "steps": steps}


static func prelevel(st: Dictionary, kinds: Array) -> Array:
	var ctx := _new_wave(st)
	for k in kinds.size():
		var cells := _free_fruit(ctx)
		if cells.is_empty():
			break
		var c: int = cells[rng_int(st, cells.size())]
		var v: int = kinds[k]
		if v == LH:
			v = LH if rng_int(st, 2) == 0 else LV
		st.item[c] = v
		st.ids[c] = st.nextId
		st.nextId += 1
		ctx.fresh[c] = 1
		_push(ctx, {"e": "make", "i": c, "id": st.ids[c], "v": v, "d": k * 0.25})
	return [{"t": "clear", "ev": ctx.ev, "dur": ctx.end + 0.3}]


static func celebrate(st: Dictionary) -> Dictionary:
	var steps: Array = []
	var bonus: int = st.moves
	for round_i in 6:
		var ctx := _new_wave(st)
		if st.moves > 0:
			var n: int = st.moves
			for k in n:
				var cells: Array = []
				for i in st.n:
					if is_fruit(st.item[i]) and st.caramel[i] == 0:
						cells.append(i)
				if cells.is_empty():
					break
				var c: int = cells[rng_int(st, cells.size())]
				st.item[c] = LH if rng_int(st, 2) == 0 else LV
				st.ids[c] = st.nextId
				st.nextId += 1
				_push(ctx, {"e": "make", "i": c, "id": st.ids[c], "v": st.item[c], "d": k * 0.07, "fromMoves": 1})
				st.moves -= 1
			st.moves = 0
		var list: Array = []
		for i in st.n:
			if is_power(st.item[i]) and st.caramel[i] == 0:
				list.append(i)
		if list.is_empty():
			break
		var start: float = ctx.end + 0.25
		for k in list.size():
			var p: int = list[k]
			_enqueue(ctx, {"k": st.item[p], "i": p, "d": start + k * 0.1, "color": -1, "id": st.ids[p]})
			_remove_item(ctx, p, start + k * 0.1, "fire", -1)
		_run_queue(ctx)
		steps.append({"t": "clear", "ev": ctx.ev, "dur": ctx.end})
		_settle(st, steps)
		_resolve(st, [], [], steps)
	return {"steps": steps, "bonus": bonus}


# ---------------------------------------------------------------- checks
static func has_move(st: Dictionary) -> bool:
	for i in st.n:
		if st.exists[i] and is_power(st.item[i]) and st.caramel[i] == 0:
			return true
	return not find_move(st).is_empty()


## Best plain swap as [a, b]; empty array when none.
static func find_move(st: Dictionary) -> Array:
	var w: int = st.w
	var best: Array = []
	var best_score := -1
	for i in st.n:
		var x: int = i % w
		var cand := [i + 1 if x < w - 1 else -1, i + w if i + w < st.n else -1]
		for j in cand:
			if j < 0 or not can_swap(st, i, j):
				continue
			var u: int = st.item[i]
			var v: int = st.item[j]
			var score := 0
			if is_power(u) or is_power(v):
				score = 30
			else:
				st.item[i] = v
				st.item[j] = u
				var gs := find_groups(st)
				st.item[i] = u
				st.item[j] = v
				for g in gs:
					score += g.cells.size() + (10 if g.power != EMPTY else 0)
			if score > best_score:
				best_score = score
				best = [i, j]
	return best


static func _shuffle(st: Dictionary, steps: Array) -> void:
	var cells: Array = []
	for i in st.n:
		if is_fruit(st.item[i]) and st.caramel[i] == 0:
			cells.append(i)
	var before: Array = []
	var ids: Array = []
	for c in cells:
		before.append(st.item[c])
		ids.append(st.ids[c])
	var order: Array = []
	for k in cells.size():
		order.append(k)
	var ok := false
	var tries := 0
	while tries < 40 and not ok:
		var k := order.size() - 1
		while k > 0:
			var r := rng_int(st, k + 1)
			var t: int = order[k]
			order[k] = order[r]
			order[r] = t
			k -= 1
		for j in cells.size():
			st.item[cells[j]] = before[order[j]]
		ok = find_groups(st).is_empty() and not find_move(st).is_empty()
		tries += 1
	var recolor: Array = []
	if not ok:
		tries = 0
		while tries < 40 and not ok:
			_reroll(st, cells)
			ok = find_groups(st).is_empty() and not find_move(st).is_empty()
			tries += 1
		for c in cells:
			recolor.append({"i": c, "v": st.item[c]})
	var moves: Array = []
	for k in cells.size():
		st.ids[cells[k]] = ids[order[k]]
		moves.append({"id": ids[order[k]], "from": cells[order[k]], "to": cells[k]})
	steps.append({"t": "shuffle", "moves": moves, "recolor": recolor})


static func won(st: Dictionary) -> bool:
	for g in st.goals:
		if g.n > 0:
			return false
	return true


static func lost(st: Dictionary) -> bool:
	return not won(st) and st.moves <= 0


static func clone(st: Dictionary) -> Dictionary:
	return st.duplicate(true)


static func goal_move(st: Dictionary) -> Array:
	var best: Array = []
	var best_v := -1
	for i in st.n:
		var cand := [i + 1 if i % st.w < st.w - 1 else -1, i + st.w if i + st.w < st.n else -1]
		for j in cand:
			if j < 0 or not can_swap(st, i, j):
				continue
			var t := clone(st)
			var before := 0
			var after := 0
			for g in t.goals:
				before += g.n
			swap(t, i, j)
			for g in t.goals:
				after += g.n
			if before - after > best_v:
				best_v = before - after
				best = [i, j]
	return best


## Same fingerprint as web/engine.js digest().
static func digest(st: Dictionary) -> String:
	var parts: PackedStringArray = [str(st.moves), str(st.seed), str(st.nextId)]
	for i in st.n:
		parts.append("%d:%d:%d:%d:%d:%d" % [st.item[i], st.basket[i], st.cream[i], st.caramel[i], st.honey[i], st.charge[i]])
	for g in st.goals:
		parts.append("%d=%d" % [g.t, g.n])
	return ",".join(parts)
