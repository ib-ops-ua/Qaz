# ============================================================
# MODULE: Real-money purchases (native client)
# FILE: src/store.gd
#
# PURPOSE:
# Sells the products listed in data/meta.json "store" through Google
# Play Billing. Two plugin generations are supported, both optional:
#   - godot-google-play-billing 3.x: GDScript class BillingClient
#   - 2.x: Engine singleton "GodotGooglePlayBilling"
# Without a plugin (desktop, editor, CI builds) the game runs a test
# purchase that is clearly marked and charges nothing.
#
# IMPORTANT:
# The billing path cannot run here; it has to be checked on a phone
# with the app on an internal test track. See PAYMENTS.md. Product
# ids in Play Console must match meta.json. All products are
# consumable except "starter" (one per player).
# ============================================================
class_name Store
extends RefCounted

var main
var client = null          # BillingClient (3.x) or the 2.x singleton
var kind := ""             # "v3", "v2" or "" (test mode)
var ready := false
var prices: Dictionary = {}  # id -> formatted price from Google Play
var waiting: Dictionary = {} # id -> Callable(ok: bool, coins: int)


func _init(m) -> void:
	main = m
	_connect()


func products() -> Array:
	return main.META.store.products


func product(id: String) -> Dictionary:
	for p in products():
		if String(p.id) == id:
			return p
	return {}


func test_mode() -> bool:
	return kind == "" or not ready


func available(p: Dictionary) -> bool:
	return not (p.get("once", false) and P().bought.has(String(p.id)))


func P() -> Dictionary:
	return main.P


func currency() -> String:
	return "UAH" if main.lang == "uk" or OS.get_locale().ends_with("UA") else "USD"


func price(id: String) -> String:
	if prices.has(id):
		return String(prices[id])
	var p := product(id)
	var cur := currency()
	var v: float = float(p.price[cur])
	return ("%.2f ₴" % v).replace(".", ",") if cur == "UAH" else "$%.2f" % v


## Gives the player what a product holds and returns the coins it added.
func deliver(id: String) -> int:
	var p := product(id)
	var pr := P()
	var got := 0
	match String(p.kind):
		"piggy":
			got = int(pr.piggy)
			pr.coins = int(pr.coins) + got
			pr.piggy = 0
		"coins":
			got = int(p.coins)
			pr.coins = int(pr.coins) + got
		"bundle":
			got = int(p.coins)
			main.live.grant({"coins": p.coins, "tools": p.tools, "boosts": p.boosts, "infMin": p.infMin})
	if p.get("once", false):
		pr.bought.append(String(p.id))
	main.save()
	return got


## cb(ok: bool, coins: int)
func buy(id: String, cb: Callable) -> void:
	if test_mode():
		main.ui.open("payTest", {"id": id, "cb": cb})
		return
	waiting[id] = cb
	client.purchase(id)


# ---------------------------------------------------------------- plugin glue
func _connect() -> void:
	if OS.get_name() != "Android":
		return
	for c in ProjectSettings.get_global_class_list():
		if String(c.get("class", "")) == "BillingClient":
			client = load(String(c.path)).new()
			kind = "v3"
			break
	if kind == "" and Engine.has_singleton("GodotGooglePlayBilling"):
		client = Engine.get_singleton("GodotGooglePlayBilling")
		kind = "v2"
	if kind == "":
		return
	if kind == "v3":
		client.connected.connect(_on_connected)
		client.query_product_details_response.connect(_on_details_v3)
		client.on_purchase_updated.connect(_on_purchases_v3)
		client.query_purchases_response.connect(_on_purchases_v3)
		client.start_connection()
	else:
		client.connected.connect(_on_connected)
		client.product_details_query_completed.connect(_on_details_v2)
		client.purchases_updated.connect(_on_purchases_v2)
		client.purchase_error.connect(_on_error_v2)
		client.startConnection()


func _ids() -> PackedStringArray:
	var out := PackedStringArray()
	for p in products():
		out.append(String(p.id))
	return out


func _on_connected() -> void:
	ready = true
	if kind == "v3":
		client.query_product_details(_ids(), client.ProductType.INAPP)
		client.query_purchases(client.ProductType.INAPP)
	else:
		client.queryProductDetails(_ids(), "inapp")
		client.queryPurchases("inapp")


func _on_details_v3(response: Dictionary) -> void:
	for d in response.get("product_details", []):
		var offer: Dictionary = d.get("one_time_purchase_offer_details", {})
		if offer.has("formatted_price"):
			prices[String(d.product_id)] = String(offer.formatted_price)


func _on_details_v2(details: Array) -> void:
	for d in details:
		var offer: Dictionary = d.get("one_time_purchase_offer_details", {})
		if offer.has("formatted_price"):
			prices[String(d.get("product_id", ""))] = String(offer.formatted_price)


## Paid purchases are delivered once, then consumed (or acknowledged for the
## one-off starter pack) so Google does not refund them after three days.
func _settle(ids: Array, token: String, state: int) -> void:
	if state != 1:  # 1 = PURCHASED; 2 = PENDING waits for the bank
		return
	for id in ids:
		var got := deliver(String(id))
		if waiting.has(id):
			waiting[id].call(true, got)
			waiting.erase(id)
		var once: bool = product(String(id)).get("once", false)
		if kind == "v3":
			if once:
				client.acknowledge_purchase(token)
			else:
				client.consume_purchase(token)
		else:
			if once:
				client.acknowledgePurchase(token)
			else:
				client.consumePurchase(token)


func _on_purchases_v3(response: Dictionary) -> void:
	if int(response.get("response_code", 0)) != 0:
		for id in waiting.keys():
			waiting[id].call(false, 0)
		waiting.clear()
		return
	for pur in response.get("purchases", []):
		if pur.get("is_acknowledged", false):
			continue
		_settle(pur.get("product_ids", []), String(pur.purchase_token), int(pur.get("purchase_state", 0)))


func _on_purchases_v2(purchases: Array) -> void:
	for pur in purchases:
		if pur.get("is_acknowledged", false):
			continue
		_settle(pur.get("products", []), String(pur.purchase_token), int(pur.get("purchase_state", 0)))


func _on_error_v2(_code: int, _message: String) -> void:
	for id in waiting.keys():
		waiting[id].call(false, 0)
	waiting.clear()
