# ============================================================
# MODULE: Visual QA driver (native client)
# FILE: src/qa.gd
#
# PURPOSE:
# Plays a short scripted session and saves screenshots so layout
# changes can be reviewed without a phone:
#   godot --rendering-driver opengl3 --resolution 390x844 -- --qa=DIR
# Never active in a normal launch.
# ============================================================
extends Node

var main
var out := ""


func _init(m, dir: String) -> void:
	main = m
	out = dir


func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(out)
	_run()


func _wait(t: float) -> void:
	await get_tree().create_timer(t).timeout


func _until(cond: Callable, limit := 15.0) -> void:
	var t := 0.0
	while not cond.call() and t < limit:
		await get_tree().create_timer(0.1).timeout
		t += 0.1


func _has(id: String) -> bool:
	for z in main.paint.zones:
		if z.id == id:
			return true
	return false


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(out.path_join(name + ".png"))


func _press(id: String) -> bool:
	for z in main.paint.zones:
		if z.id == id:
			var p := Vector2(z.x + z.w / 2, z.y + z.h / 2)
			main._down(p)
			main._up(p)
			return true
	printerr("qa: no zone ", id)
	return false


func _drag(a: int, b: int) -> void:
	var bv: BoardView = main.board
	main._down(Vector2(bv.px(a), bv.py(a)))
	main._move(Vector2(bv.px(b), bv.py(b)))
	main._up(Vector2(bv.px(b), bv.py(b)))


func _run() -> void:
	main.P = main.blank()
	main.live.fill(main.P)
	main.apply_lang()
	main.ui.pops.clear()
	main.ui.open("welcome")
	await _wait(1.0)
	await _shot("01_welcome")
	_press("welcome-go")
	await _wait(0.8)
	await _shot("02_start")
	_press("go")
	await _wait(2.4)
	await _shot("03_play")
	var t: Dictionary = main.board.tut
	if t.has("move"):
		_drag(t.move[0], t.move[1])
		await _wait(0.3)
		await _shot("04_mid")
		await _wait(2.6)
		await _shot("05_after")
	main.P.level = 9
	main.P.run = null
	main.ui.close_all()
	main.ui.go_home(false)
	await _wait(0.6)
	await _shot("06_home")
	main.ui.open_start()
	await _wait(0.6)
	_press("go")
	await _wait(2.4)
	await _shot("07_level9")
	main.P.level = 15
	main.P.run = null
	main.ui.go_home(false)
	main.ui.open_start()
	await _wait(0.5)
	_press("go")
	await _wait(2.4)
	var m: Array = M3.find_move(main.board.st)
	main.board.tut = {}
	if not m.is_empty():
		_drag(m[0], m[1])
	await _wait(0.45)
	await _shot("08_level15")
	main.ui.open("help")
	await _wait(0.6)
	await _shot("09_help")
	# Win flow: finish the goals in place and let the celebration run.
	main.ui.close_all()
	for g in main.board.st.goals:
		g.n = 0
	var mv: Array = M3.find_move(main.board.st)
	main.board.st.moves = 6
	if not mv.is_empty():
		_drag(mv[0], mv[1])
	await _until(func(): return not main.ui.banner.is_empty())
	await _wait(0.5)
	await _shot("10_banner")
	await _until(func(): return _has("skip"))
	_press("skip")
	await _until(func(): return not main.ui.pops.is_empty())
	await _wait(1.0)
	await _shot("11_win")
	_press("win-next")
	await _wait(1.6)
	await _shot("12_home_after")
	main.P.stars = 10
	main.ui.open_tasks()
	await _wait(0.6)
	await _shot("13_tasks")
	_press("task0")
	await _wait(1.0)
	await _shot("14_build")
	await _wait(1.0)
	await _shot("15_built")
	main.ui.close_all()
	main.ui.open("settings")
	await _wait(0.6)
	await _shot("16_settings")
	_press("lang")
	await _wait(0.6)
	await _shot("17_lang")
	main.ui.close()
	await _wait(0.3)
	_press("transfer")
	await _wait(0.6)
	await _shot("18_transfer")
	# The code must survive a round trip through the transfer format.
	var code: String = main.export_code()
	var back: Dictionary = main.read_code(code)
	print("QA transfer ", "PASS" if int(back.get("level", -1)) == int(main.P.level) and int(back.coins) == int(main.P.coins) else "FAIL", " ", code.length())
	print("QA transfer damaged ", "PASS" if main.read_code(code.substr(0, code.length() - 4) + "AAAA").is_empty() else "FAIL")
	main.ui.close()
	await _wait(0.3)
	_press("privacy")
	await _wait(0.6)
	await _shot("18_privacy")
	main.ui.close_all()
	main.ui.open("note", {"title": main.T("soon"), "text": main.T("soonText"), "spr": "kr_wave"})
	await _wait(0.6)
	await _shot("18_soon")
	# Events, tiers and the new obstacles.
	main.ui.close_all()
	var pr: Dictionary = main.P
	pr.level = 25
	pr.stars = 7
	pr.chapter = 4
	pr.built = [0, 3]
	pr.coins = 900
	pr.streak = 3
	pr.piggy = 1240
	pr.chestStars = 15
	pr.daily = {"day": -1, "last": ""}
	main.live.race_start()
	main.ui.daily_shown = true
	main.ui.go_home(false)
	await _wait(1.2)
	await _shot("20_home_live")
	for kind in ["daily", "chest", "piggy", "race", "bank", "streak"]:
		main.ui.close_all()
		main.ui.open(kind)
		await _wait(0.5)
		await _shot("21_" + kind)
	main.ui.close_all()
	main.ui.open_start()
	await _wait(0.6)
	await _shot("22_start_hard")
	for n in [22, 32, 42, 52]:
		main.ui.close_all()
		main.ui.start_level(main.ui.level_def(n), [false, false, false])
		await _wait(2.6)
		await _shot("23_level_%d" % n)
	get_tree().quit()
