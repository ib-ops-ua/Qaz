## Resolve OS locale at startup and resume. Manual profile selection wins.
extends RefCounted

static func choose(tag: String, catalog: Array) -> int:
	var parts := tag.to_lower().replace("_","-").split("-")
	var code := parts[0]
	if code=="zh":
		code = "zh-hant" if "hant" in parts or ("hans" not in parts and ("tw" in parts or "hk" in parts or "mo" in parts)) else "zh-hans"
	if code=="en":
		code = "en-gb" if "gb" in parts or "uk" in parts else "en-us"
	if code=="pt" and "br" in parts:
		code = "pt-br"
	if code=="pa" and ("arab" in parts or ("pk" in parts and "guru" not in parts)):
		code = "en-us"
	if code=="sr" and "latn" in parts:
		code = "sr-latn"
	elif code=="sr" and "me" in parts:
		code = "cnr"
	code = {"no":"nb","iw":"he","in":"id","tl":"fil","pt":"pt-pt"}.get(code,code)
	for i in catalog.size():
		if catalog[i].id.to_lower()==code:
			return i
	return 1
