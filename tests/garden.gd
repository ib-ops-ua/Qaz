## Calendar and saved bonus state are independent of time zone and frame rate.
extends SceneTree
const Daily = preload("res://src/daily.gd")
const Saves = preload("res://src/saves.gd")
const Generator = preload("res://src/generator.gd")

func _init():
	var a := Daily.initial()
	var store := Saves.new()
	store.prefix = "user://garden-test-"
	store.read()
	var level := Generator.make(3)
	var moves := [-1,-1,-1,-1,-1,-1]
	var expected := 0
	for i in 240:
		var day := 21000+i
		assert(Daily.visit(a,day))
		expected += 10+5*(i%7)
		assert(a[2]==expected and a[5]==i%99+1 and a[7]==(i+1)/99)
		assert(not Daily.visit(a,day) and not Daily.visit(a,day-1))
		var order := Daily.order(day)
		assert(not Daily.turn(a,order.find(3)))
		for n in range(1,7):
			var slot := order.find(n)
			assert(Daily.turn(a,slot) and not Daily.turn(a,slot))
			assert(store.write(level,-1,moves,a))
			var profile := store.read()
			assert(profile.daily==a and profile.moves==moves)
			a = profile.daily
			assert(not Daily.visit(a,day))
		expected += 15
		assert(a[2]==expected)
	assert(Daily.visit(a,22000) and a[5]==1 and a[6]==99 and a[7]==2 and a[2]>expected)
	assert(not store.write(level,-1,moves,[1,2,3,7,1,1,1,0]))
	print("PASS 240 daily gifts, 1440 bolt restores, duplicate taps, skipped dates and 99-day rollovers")
	quit()
