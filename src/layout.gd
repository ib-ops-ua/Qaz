## Safe-area fit plus compact layout for short portrait and square displays.
extends RefCounted

static func fit(area: Rect2, fold := 0) -> Dictionary:
	var wide := fold==1 or (fold==0 and area.size.x >= area.size.y*1.18)
	var compact := fold==0 and not wide and area.size.y<area.size.x*1.64
	var design := Vector2(800,500) if wide else Vector2(400,760)
	if fold==2:
		design.y = 1040
	elif compact:
		design.y = 560
	var factor := minf(area.size.x/design.x,area.size.y/design.y)
	return {"wide":wide,"compact":compact,"scale":factor,"offset":area.get_center()-design*factor/2}
