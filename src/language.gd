## Resolve OS locale on a clean install. Manual profile selection wins.
extends RefCounted

static func choose(tag: String, catalog: Array) -> int:
	var parts := tag.to_lower().replace("_","-").split("-")
	var code := parts[0]
	if code=="zh":
		code = "zh-hant" if "hant" in parts or ("hans" not in parts and ("tw" in parts or "hk" in parts or "mo" in parts)) else "zh-hans"
	if code=="en":
		code = "en-gb" if "gb" in parts or "uk" in parts else "en-us"
	if code=="sr" and "me" in parts:
		code = "cnr"
	code = {"no":"nb","iw":"he","in":"id","tl":"fil","pt":"pt-pt"}.get(code,code)
	for i in catalog.size():
		if catalog[i].id.to_lower()==code:
			return i
	return 1
