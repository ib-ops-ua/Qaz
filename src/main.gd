# ============================================================
# PROJECT: Смачний пікнік · Під ліщиною
# MODULE: Native client root
# FILE: src/main.gd
#
# PURPOSE:
# Loads data and assets, keeps the profile (lives, coins, stars,
# tools, chapter), plays sounds, schedules delayed calls, routes
# touches and redraws the three drawing layers every frame.
#
# DEPENDENCIES: M3 (src/engine.gd), Paint, Fx, BoardView, Ui.
# IMPORTANT: game rules live only in M3; this file never changes the board.
# ============================================================
extends Node2D

const SAVE_PATH := "user://picnic_v4.json"
const TOOL_KEYS := ["spoon", "wheel", "honey", "whisk"]
const SFX := ["bad", "basket", "blast", "build", "click", "coin", "cream", "goal", "jar", "jelly", "line", "lose", "make", "mix", "plane", "pop", "star", "swap", "win"]

## A drawing layer that forwards _draw() to a callback.
class Layer extends Node2D:
	var cb: Callable
	func _draw() -> void:
		if cb.is_valid():
			cb.call(self)

var LEVELS: Array = []
var META: Dictionary = {}
var LANGS: Array = []
var lang := "en-US"
var rtl := false
var dicts: Dictionary = {}
var P: Dictionary = {}
var storage_ok := true
var now := 0.0
var dt := 0.016
var W := 400.0
var H := 860.0
var play_l: Dictionary = {}

var paint := Paint.new()
var fx := Fx.new()
var board: BoardView
var ui: Ui
var live: Live

var under: Layer
var mask: Layer
var items: Layer
var over: Layer
var sounds: Dictionary = {}
var players: Array = []
var timers: Array = []
var touch: Dictionary = {}
var remind: Remind
var show_fps := false
# Background music: the track that should play, the one playing and its fade.
var music_streams: Dictionary = {}
var music_player: AudioStreamPlayer
var music_want := ""
var music_name := ""
var music_vol := 0.0
const MUSIC_VOL := 0.32
const VERSION := "4.3"
const CODE_TAG := "PIKNIK4"


func _ready() -> void:
	LEVELS = JSON.parse_string(FileAccess.get_file_as_string("res://data/levels.json")).levels
	META = JSON.parse_string(FileAccess.get_file_as_string("res://data/meta.json"))
	LANGS = JSON.parse_string(FileAccess.get_file_as_string("res://data/i18n/languages.json"))
	paint.load_assets()
	for n in SFX:
		sounds[n] = load("res://art/sfx/%s.wav" % n)
	for k in 10:
		var pl := AudioStreamPlayer.new()
		add_child(pl)
		players.append(pl)
	for n in ["home", "play"]:
		var st = load("res://art/music/%s.ogg" % n)
		if st != null:
			st.loop = true
			music_streams[n] = st
	music_player = AudioStreamPlayer.new()
	add_child(music_player)
	P = _load_profile()
	live = Live.new(self)
	live.fill(P)
	apply_lang()
	remind = Remind.new(self)
	board = BoardView.new(self)
	ui = Ui.new(self)
	under = _layer(_draw_under)
	mask = _layer(_draw_mask)
	mask.clip_children = CanvasItem.CLIP_CHILDREN_ONLY
	items = Layer.new()
	items.cb = _draw_items
	mask.add_child(items)
	over = _layer(_draw_over)
	_measure()
	get_viewport().size_changed.connect(_measure)
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--qa="):
			add_child(load("res://src/qa.gd").new(self, arg.substr(5)))
			return
	if P.run != null:
		ui.resume()
	elif not P.seen.has("welcome"):
		ui.open("welcome")


func _layer(cb: Callable) -> Layer:
	var l := Layer.new()
	l.cb = cb
	add_child(l)
	return l


func _measure() -> void:
	var size := get_viewport_rect().size
	W = size.x
	H = size.y
	var safe := DisplayServer.get_display_safe_area()
	var screen := DisplayServer.screen_get_size()
	ui.top_inset = 0.0
	if screen.y > 0 and safe.position.y > 0:
		ui.top_inset = minf(40.0, float(safe.position.y) / float(screen.y) * H)


func _process(delta: float) -> void:
	dt = minf(0.05, delta)
	now += dt
	paint.now = now
	var due: Array = []
	for t in timers:
		t.left -= dt
		if t.left <= 0.0:
			due.append(t)
	for t in due:
		timers.erase(t)
		t.fn.call()
	_music_step()
	fx.update(dt)
	if ui.screen == "play" and not board.st.is_empty():
		board.update(dt)
	ui.update(dt)
	under.queue_redraw()
	mask.queue_redraw()
	items.queue_redraw()
	over.queue_redraw()


func _draw_under(ci: CanvasItem) -> void:
	paint.begin(ci)
	ui.draw_under()


func _draw_mask(ci: CanvasItem) -> void:
	if ui.screen == "play" and not board.st.is_empty():
		paint.begin(ci)
		board.draw_mask(paint)


func _draw_items(ci: CanvasItem) -> void:
	if ui.screen == "play" and not board.st.is_empty():
		paint.begin(ci)
		if fx.shake > 0.0:
			paint.push_xf(Transform2D(0.0, Vector2((randf() - 0.5) * fx.shake * 10.0, (randf() - 0.5) * fx.shake * 10.0)))
		board.draw_items(paint, false)


func _draw_over(ci: CanvasItem) -> void:
	paint.begin(ci)
	ui.draw_over()


# ---------------------------------------------------------------- input
func _hit(pos: Vector2) -> Dictionary:
	var zs: Array = paint.zones
	for k in range(zs.size() - 1, -1, -1):
		var z: Dictionary = zs[k]
		if pos.x >= z.x and pos.y >= z.y and pos.x < z.x + z.w and pos.y < z.y + z.h:
			return z
	return {}


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.index != 0:
			if event.pressed:
				_cancel()
			return
		if event.pressed:
			_down(event.position)
		else:
			_up(event.position)
	elif event is InputEventScreenDrag:
		if event.index == 0:
			_move(event.position)
	elif event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		_back()
	elif event is InputEventKey and event.pressed and event.keycode == KEY_BACK:
		_back()


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		_back()
	elif what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_CLOSE_REQUEST:
		save()
		if remind != null:
			remind.schedule(live.reminders(ms_now()))
	elif what == NOTIFICATION_APPLICATION_RESUMED and remind != null:
		remind.cancel_all()
	if what == NOTIFICATION_APPLICATION_RESUMED and not P.is_empty() and String(P.get("lang", "auto")) == "auto":
		# The phone language may have changed while the game was in the background.
		apply_lang()


func _back() -> void:
	if not ui.pops.is_empty():
		ui.close()
	elif ui.screen == "play" and not board.busy:
		ui.open("pause")


func _cancel() -> void:
	touch = {}
	paint.press = {}
	board.drag = {}


func _down(pos: Vector2) -> void:
	var z := _hit(pos)
	touch = {"pos": pos, "last": pos, "z": z}
	if not z.is_empty() and not z.opts.get("pan", false):
		paint.press = {"id": z.id, "inside": true}
		return
	if ui.screen == "play" and ui.pops.is_empty() and not ui.skip_hint and ui.banner.is_empty():
		board.down(pos.x, pos.y)


func _move(pos: Vector2) -> void:
	if touch.is_empty():
		return
	var z: Dictionary = touch.z
	if not z.is_empty() and z.opts.get("pan", false):
		ui.home_pan(pos.x - touch.last.x)
		touch.last = pos
		return
	if not z.is_empty():
		paint.press = {"id": z.id, "inside": pos.x >= z.x and pos.y >= z.y and pos.x < z.x + z.w and pos.y < z.y + z.h}
		return
	if ui.screen == "play":
		board.move(pos.x, pos.y)


func _up(pos: Vector2) -> void:
	if touch.is_empty():
		return
	var z: Dictionary = touch.z
	touch = {}
	paint.press = {}
	if not z.is_empty() and not z.opts.get("pan", false):
		var hit := _hit(pos)
		if not hit.is_empty() and hit.id == z.id and z.fn.is_valid():
			sound("click")
			z.fn.call()
		return
	if ui.screen == "play" and ui.pops.is_empty():
		board.up(pos.x, pos.y)


# ---------------------------------------------------------------- services
func later(sec: float, fn: Callable) -> void:
	timers.append({"left": sec, "fn": fn})


func sound(name: String, rate := 1.0, vol := 0.9) -> void:
	if not P.get("sound", true) or not sounds.has(name):
		return
	for pl in players:
		if not pl.playing:
			pl.stream = sounds[name]
			pl.pitch_scale = rate
			pl.volume_db = linear_to_db(vol)
			pl.play()
			return


func buzz(ms: int) -> void:
	if P.get("vibro", true):
		Input.vibrate_handheld(ms)


## Says which music track should play; the fade happens in _music_step().
func music(name: String) -> void:
	music_want = name


func _music_step() -> void:
	var want := music_want if bool(P.get("music", true)) else ""
	if want != music_name:
		# Fade out, then switch.
		music_vol = maxf(0.0, music_vol - dt / 0.6 * MUSIC_VOL)
		if music_vol <= 0.0:
			music_name = want
			if want != "" and music_streams.has(want):
				music_player.stream = music_streams[want]
				music_player.play()
			else:
				music_player.stop()
	elif music_name != "":
		music_vol = minf(MUSIC_VOL, music_vol + dt / 1.2 * MUSIC_VOL)
	music_player.volume_db = linear_to_db(maxf(0.0001, music_vol))


func ms_now() -> float:
	return Time.get_unix_time_from_system() * 1000.0


func lives() -> int:
	if live != null and live.infinite():
		return int(META.economy.maxLives)
	var t := ms_now()
	var keep: Array = P.lost.filter(func(x): return float(x) > t)
	if keep.size() != P.lost.size():
		P.lost = keep
		save()
	return int(META.economy.maxLives) - keep.size()


func lose_life() -> void:
	if live != null and live.infinite():
		return
	var t := ms_now()
	var step := float(META.economy.lifeMinutes) * 60000.0
	var last := t
	for x in P.lost:
		last = maxf(last, float(x))
	P.lost.append(maxf(t, last) + step)
	save()


func next_life_in() -> float:
	if P.lost.is_empty():
		return 0.0
	var m := INF
	for x in P.lost:
		m = minf(m, float(x))
	return maxf(0.0, m - ms_now())


func clock(ms: float) -> String:
	var s := int(ceil(ms / 1000.0))
	if s >= 3600:
		return "%d:%02d:%02d" % [s / 3600, (s / 60) % 60, s % 60]
	return "%d:%02d" % [s / 60, s % 60]


# ---------------------------------------------------------------- language
## 70 dictionaries ship in data/i18n. "auto" follows the phone language;
## a manual pick from Settings is kept in the profile.
func _dict(code: String) -> Dictionary:
	if not dicts.has(code):
		var path := "res://data/i18n/%s.json" % code
		var d = JSON.parse_string(FileAccess.get_file_as_string(path)) if FileAccess.file_exists(path) else null
		dicts[code] = d if d is Dictionary else {}
	return dicts[code]


func T(key: String, params := {}) -> String:
	var s = _dict(lang).get(key)
	if s == null:
		s = _dict("en-US").get(key)
	if s == null:
		s = _dict("uk").get(key, key)
	var out := String(s)
	for k in params.keys():
		out = out.replace("{%s}" % k, str(params[k]))
	return out


func lang_name(code: String) -> String:
	for l in LANGS:
		if String(l.code) == code:
			return String(l.name)
	return code


func has_lang(code: String) -> bool:
	for l in LANGS:
		if String(l.code) == code:
			return true
	return false


## Maps a locale such as "uk_UA", "zh_Hant_TW" or "pt-BR" to a shipped language.
func pick_lang(tag: String) -> String:
	var t := tag.replace("_", "-").to_lower()
	var parts := t.split("-")
	var base: String = parts[0]
	for l in LANGS:
		if String(l.code).to_lower() == t:
			return String(l.code)
	if base == "zh":
		return "zh-Hant" if (t.contains("hant") or t.contains("-tw") or t.contains("-hk") or t.contains("-mo")) else "zh-Hans"
	if base == "en":
		for r in ["-gb", "-ie", "-au", "-nz", "-za", "-in"]:
			if t.contains(r):
				return "en-GB"
		return "en-US"
	var alias := {"pt": "pt-PT", "no": "nb", "nb": "nb", "tl": "fil", "iw": "he", "in": "id", "sh": "hr"}
	if alias.has(base):
		return alias[base]
	for l in LANGS:
		if String(l.code).to_lower() == base:
			return String(l.code)
	return "en-US"


func device_lang() -> String:
	return pick_lang(OS.get_locale())


func apply_lang() -> void:
	var want: String = String(P.get("lang", "auto"))
	if want == "auto" or not has_lang(want):
		want = device_lang()
	lang = want
	rtl = lang in ["ar", "he", "fa", "ur"]
	paint.lang = lang
	paint.rtl = rtl
	TranslationServer.set_locale(lang.replace("-", "_"))


func ch_text(field: String, k := -1) -> String:
	return T("ch%d.%s" % [(int(P.chapter) if k < 0 else k) + 1, field])


func task_name(ti: int, k := -1) -> String:
	return T("ch%d.t%d" % [(int(P.chapter) if k < 0 else k) + 1, ti + 1])


# ---------------------------------------------------------------- profile
func blank() -> Dictionary:
	return {"v": 4, "level": 1, "coins": int(META.economy.startCoins), "stars": 0, "lost": [], "chapter": 0, "built": [],
		"tools": [0, 0, 0, 0], "boosts": [0, 0, 0], "seen": {}, "sound": true, "music": true, "vibro": true, "remind": true,
		"run": null, "tries": 0, "lang": "auto"}


## A profile from saved JSON on top of the defaults; {} if it is not a save.
func _profile_from(data) -> Dictionary:
	if not (data is Dictionary and int(data.get("v", 0)) == 4 and int(data.get("level", 0)) >= 1 \
			and data.get("tools") is Array and data.get("built") is Array):
		return {}
	var p := blank()
	for k in data.keys():
		p[k] = data[k]
	for k in ["level", "coins", "stars", "chapter", "tries"]:
		p[k] = int(p[k])
	p.built = p.built.map(func(x): return int(x))
	p.tools = p.tools.map(func(x): return int(x))
	p.boosts = p.boosts.map(func(x): return int(x))
	if p.run != null:
		p.run.st = fix_state(p.run.st)
	return p


func _load_profile() -> Dictionary:
	if FileAccess.file_exists(SAVE_PATH):
		var p := _profile_from(JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH)))
		if not p.is_empty():
			return p
	return blank()


# ---------------------------------------------------------------- progress transfer
# The whole save (without a level in progress) as text with a checksum;
# the HTML client reads and writes the same format.
static func hash32(s: String) -> String:
	var h := 0x811c9dc5
	for i in s.length():
		h = ((h ^ s.unicode_at(i)) * 0x01000193) & 0xFFFFFFFF
	return "%08x" % h


func export_code() -> String:
	var p := P.duplicate(true)
	p.run = null
	var body := Marshalls.utf8_to_base64(JSON.stringify(p))
	return CODE_TAG + "-" + hash32(body) + "-" + body


## The profile in a code, or {} if the code is damaged.
func read_code(text: String) -> Dictionary:
	var s := text.strip_edges().replace(" ", "").replace("\n", "").replace("\r", "").replace("\t", "")
	var parts := s.split("-")
	if parts.size() != 3 or parts[0] != CODE_TAG or hash32(parts[2]) != parts[1].to_lower():
		return {}
	var p := _profile_from(JSON.parse_string(Marshalls.base64_to_utf8(parts[2])))
	if not p.is_empty():
		p.run = null
	return p


func use_profile(p: Dictionary) -> void:
	P = blank()
	for k in p.keys():
		P[k] = p[k]
	live.fill(P)
	save()
	apply_lang()


func save() -> void:
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f == null:
		storage_ok = false
		return
	f.store_string(JSON.stringify(P))
	f.close()
	storage_ok = true


## JSON turns every number into a float; the rules need integers back.
func fix_state(st: Dictionary) -> Dictionary:
	for k in ["w", "h", "n", "seed", "nextId", "colors", "moves", "jarQueue", "jarMax", "used", "honeyCut"]:
		st[k] = int(st.get(k, 0))
	for k in ["caramel", "honey", "charge"]:
		if not st.has(k):
			st[k] = st.exists.map(func(_x): return 0)
	for k in ["exists", "item", "ids", "basket", "cream", "moved", "caramel", "honey", "charge"]:
		st[k] = st[k].map(func(x): return int(x))
	var gs: Array = []
	for g in st.goals:
		gs.append({"t": int(g.t), "n": int(g.n), "total": int(g.total)})
	st.goals = gs
	return st
