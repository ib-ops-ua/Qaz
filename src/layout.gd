## Shared native screen geometry. Work only inside the OS safe area.
## Both landscape rotations use the same geometry after platform rotation.
extends RefCounted

static func fit(area: Rect2, fold := 0) -> Dictionary:
	var wide := fold==1 or (fold==0 and area.size.x >= area.size.y*1.18)
	var design := Vector2(800,500) if wide else Vector2(400,760)
	if fold==2:
		design.y = 1040
	var factor := minf(area.size.x/design.x,area.size.y/design.y)
	return {"wide":wide,"scale":factor,"offset":area.get_center()-design*factor/2}

## Translate side tray and four-column locale grid back to portrait actions.
static func logical(p: Vector2, wide: bool, menu: bool, fold := 0) -> Vector2:
	if fold==2:
		# Separate the two touch surfaces. Never register a tap on the seam.
		var split := 418 if menu else 485
		if p.y>=split and p.y<split+160:
			return Vector2(-1,88)
		if p.y>=split+160:
			p.y -= 160
	if not wide:
		return p
	if not menu:
		if p.x<400:
			return p
		if p.y<105:
			return Vector2(-1,100)
		return p+Vector2(-400,380)
	if p.y<85:
		return Vector2.ZERO
	if p.y>=420:
		return Vector2(80 if p.x<400 else 320,710)
	var i := int((p.y-85)/82)*4+int(p.x/200)
	if i>=14 or p.y>=413:
		return Vector2(0,88)
	return Vector2(105+190*(i%2),130+82*(i/2))
