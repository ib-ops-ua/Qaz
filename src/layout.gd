## Safe-area fit plus compact layout for short portrait and square displays.
extends RefCounted

static func fit(area: Rect2, fold := 0) -> Dictionary:
	# Stored preference is device type. The separator follows viewport orientation.
	var wide := area.size.x>=area.size.y if fold else area.size.x>=area.size.y*1.18
	var stacked := fold!=0 and not wide and area.size.y<area.size.x*1.64
	var flip := fold!=0 and not wide and not stacked
	var compact := fold==0 and not wide and area.size.y<area.size.x*1.64
	var design := Vector2(800,500) if wide else Vector2(400,760)
	if stacked:
		design.y = 720
	elif flip:
		design.y = 1040
	elif compact:
		design.y = 560
	var factor := minf(area.size.x/design.x,area.size.y/design.y)
	return {"wide":wide,"stacked":stacked,"flip":flip,"compact":compact,"scale":factor,"offset":area.get_center()-design*factor/2}
