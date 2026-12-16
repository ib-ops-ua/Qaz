# ============================================================
# MODULE: Progress, events and the store (native client)
# FILE: src/live.gd
#
# PURPOSE:
# Port of web/live.js: win streak, difficulty rewards, piggy bank,
# daily gift, star chest, the race against bots, unlimited lives
# and real-money purchases. Numbers come from data/meta.json.
# Real purchases go through src/store.gd (Google Play Billing when
# the plugin is present, a clearly marked test purchase otherwise).
# ============================================================
class_name Live
extends RefCounted

const HOUR := 3600000.0

var main
var store: Store


func _init(m) -> void:
	main = m
	store = Store.new(m)


func P() -> Dictionary:
	return main.P


func live() -> Dictionary:
	return main.META.live


func ec() -> Dictionary:
	return main.META.economy


func unlocked(key: String) -> bool:
	return int(P().level) >= int(main.META.unlocks[key].level)


## Fields added after version 4.1; old saves get them on load.
func fill(p: Dictionary) -> void:
	var d := {"streak": 0, "best": 0, "piggy": 0, "chestStars": 0, "infUntil": 0.0, "daily": {"day": -1, "last": ""},
		"race": null, "raceNext": 0.0, "bought": [], "earned": 0}
	for k in d.keys():
		if not p.has(k):
			p[k] = d[k]
	for k in ["streak", "best", "piggy", "chestStars", "earned"]:
		p[k] = int(p[k])
	p.daily = {"day": int(p.daily.day), "last": String(p.daily.last)}
	# A save from before chapters 5-10 may sit on a finished chapter that used
	# to be the last one: move on and hand out the chapter reward.
	var chs: Array = main.META.chapters
	while int(p.chapter) < chs.size() - 1 and p.built.size() >= chs[int(p.chapter)].tasks.size():
		p.chapter = int(p.chapter) + 1
		p.built = []
		p.coins = int(p.coins) + int(ec().chapterCoins)
		for k in 4:
			p.tools[k] = int(p.tools[k]) + 1


func tier_of(lv: Dictionary) -> String:
	return String(lv.get("tier", ""))


func stars_for(lv: Dictionary) -> int:
	return int(ec().starsByTier.get(tier_of(lv), 1))


func now_ms() -> float:
	return main.ms_now()


# ---------------------------------------------------------------- lives
func infinite() -> bool:
	return float(P().infUntil) > now_ms()


func inf_left() -> float:
	return maxf(0.0, float(P().infUntil) - now_ms())


func add_infinite(minutes: float) -> void:
	P().infUntil = maxf(now_ms(), float(P().infUntil)) + minutes * 60000.0


# ---------------------------------------------------------------- streak
func streak_kinds() -> Array:
	if not unlocked("streak") or int(P().streak) <= 0:
		return []
	var r: Array = live().streak.rewards
	var kinds: Array = []
	for v in r[mini(int(P().streak), r.size()) - 1]:
		kinds.append(int(v))
	if int(P().streak) >= int(live().streak.superAt):
		kinds.append(M3.SUPER)
	return kinds


func streak_level() -> int:
	return mini(3, int(P().streak))


# ---------------------------------------------------------------- results
func on_win(lv: Dictionary, coins: int) -> Dictionary:
	var p := P()
	var tier := tier_of(lv)
	var out := {"stars": 0, "coins": coins, "piggy": 0, "race": 0}
	if int(lv.id) == int(p.level):
		out.stars = stars_for(lv)
		p.level = int(p.level) + 1
		p.stars = int(p.stars) + out.stars
		p.earned = int(p.earned) + out.stars
		if unlocked("chest"):
			p.chestStars = int(p.chestStars) + out.stars
	p.coins = int(p.coins) + coins
	if unlocked("streak"):
		p.streak = int(p.streak) + 1
		p.best = maxi(int(p.best), int(p.streak))
	if unlocked("piggy"):
		var add: int = int(live().piggy.perWin) + int(live().piggy.tierBonus.get(tier, 0))
		out.piggy = maxi(0, mini(int(live().piggy.max), int(p.piggy) + add) - int(p.piggy))
		p.piggy = int(p.piggy) + out.piggy
	if p.race != null and not race_over():
		p.race.me = int(p.race.me) + 1
		out.race = int(p.race.me)
		if int(p.race.me) >= int(live().race.target) and float(p.race.meAt) == 0.0:
			p.race.meAt = now_ms()
	main.save()
	return out


func on_lose() -> void:
	P().streak = 0
	main.save()


# ---------------------------------------------------------------- daily gift
func _day(t: float) -> String:
	var d := Time.get_datetime_dict_from_unix_time(int(t / 1000.0) + _tz_offset())
	return "%d-%d-%d" % [d.year, d.month, d.day]


func _tz_offset() -> int:
	return int(Time.get_time_zone_from_system().get("bias", 0)) * 60


func daily_ready() -> bool:
	return unlocked("daily") and String(P().daily.last) != _day(now_ms())


func daily_next() -> int:
	var d: Dictionary = P().daily
	if String(d.last) == _day(now_ms()):
		return int(d.day)
	var n: int = live().daily.rewards.size()
	return (int(d.day) + 1) % n if String(d.last) == _day(now_ms() - 86400000.0) else 0


func daily_claim() -> Dictionary:
	if not daily_ready():
		return {}
	var k := daily_next()
	var g: Dictionary = live().daily.rewards[k]
	P().daily = {"day": k, "last": _day(now_ms())}
	grant(g)
	main.save()
	return g


# ---------------------------------------------------------------- star chest
func chest_ready() -> bool:
	return unlocked("chest") and int(P().chestStars) >= int(live().chest.every)


func chest_open() -> Dictionary:
	if not chest_ready():
		return {}
	var c: Dictionary = live().chest
	P().chestStars = int(P().chestStars) - int(c.every)
	var g := {"coins": int(c.coins), "tool": randi() % 3, "n": int(c.tools), "infMin": int(c.infMin)}
	grant(g)
	main.save()
	return g


## Rewards: {coins, tool, boost, n, infMin, tools:[...], boosts:[...]}
func grant(g: Dictionary) -> void:
	var p := P()
	if g.has("coins"):
		p.coins = int(p.coins) + int(g.coins)
	if g.has("tool") and g.tool != null:
		p.tools[int(g.tool)] = int(p.tools[int(g.tool)]) + int(g.get("n", 1))
	if g.has("boost") and g.boost != null:
		p.boosts[int(g.boost)] = int(p.boosts[int(g.boost)]) + int(g.get("n", 1))
	if g.has("tools"):
		for k in g.tools.size():
			p.tools[k] = int(p.tools[k]) + int(g.tools[k])
	if g.has("boosts"):
		for k in g.boosts.size():
			p.boosts[k] = int(p.boosts[k]) + int(g.boosts[k])
	if g.has("infMin"):
		add_infinite(float(g.infMin))


# ---------------------------------------------------------------- race
func race_open() -> bool:
	return unlocked("race")


func race_can_start() -> bool:
	return race_open() and P().race == null and now_ms() >= float(P().raceNext)


func race_start() -> void:
	var R: Dictionary = live().race
	var t := now_ms()
	var bots: Array = []
	for k in int(R.bots):
		var rate: float = float(R.rate[0]) + (float(R.rate[1]) - float(R.rate[0])) * randf()
		bots.append({"face": R.names[k % R.names.size()], "rate": rate, "lag": randf() * 0.8})
	P().race = {"start": t, "end": t + float(R.hours) * HOUR, "me": 0, "meAt": 0.0, "bots": bots, "claimed": false}
	main.save()


func _bot_score(bt: Dictionary, t: float) -> int:
	var r: Dictionary = P().race
	var h := maxf(0.0, (minf(t, float(r.end)) - float(r.start)) / HOUR - float(bt.lag))
	return mini(int(live().race.target), int(floor(h * float(bt.rate))))


func _bot_done(bt: Dictionary) -> float:
	return float(P().race.start) + (float(bt.lag) + float(live().race.target) / float(bt.rate)) * HOUR


func race_over() -> bool:
	var r = P().race
	if r == null:
		return false
	var t := now_ms()
	if t >= float(r.end) or int(r.me) >= int(live().race.target):
		return true
	for bt in r.bots:
		if _bot_done(bt) <= t:
			return true
	return false


func race_table() -> Array:
	var r: Dictionary = P().race
	var t := now_ms()
	var target: int = int(live().race.target)
	var rows: Array = []
	for bt in r.bots:
		rows.append({"me": false, "face": bt.face, "score": _bot_score(bt, t), "at": _bot_done(bt)})
	rows.append({"me": true, "face": "avatar", "score": mini(target, int(r.me)), "at": float(r.meAt) if float(r.meAt) > 0.0 else INF})
	var cmp := func(a, b2):
		if a.score != b2.score:
			return a.score > b2.score
		if a.score == target:
			return a.at < b2.at
		return a.me and not b2.me
	rows.sort_custom(cmp)
	return rows


func race_place() -> int:
	var rows := race_table()
	for k in rows.size():
		if rows[k].me:
			return k + 1
	return rows.size()


func race_left() -> float:
	return maxf(0.0, float(P().race.end) - now_ms())


func race_claim() -> Dictionary:
	var place := race_place()
	var prizes: Array = live().race.prizes
	var prize = prizes[place - 1] if place <= prizes.size() else null
	if prize != null:
		var g := {"coins": int(prize.coins)}
		if prize.has("boost"):
			g.boost = 0
			g.n = int(prize.boost)
		grant(g)
	P().race = null
	P().raceNext = now_ms() + float(live().race.cooldownHours) * HOUR
	main.save()
	return {"place": place, "prize": prize}


# ---------------------------------------------------------------- reminders
## Phone reminders to schedule when the game goes to the background:
## when every life is back, and when the next daily gift is waiting
## (today at 18:00 if it is still unclaimed, else tomorrow at 10:00).
func reminders(now: float) -> Array:
	var out: Array = []
	var p := P()
	if not bool(p.get("remind", true)):
		return out
	if not p.lost.is_empty() and not infinite():
		var back := 0.0
		for x in p.lost:
			back = maxf(back, float(x))
		if back > now:
			out.append({"id": 1, "at": back, "key": "notifLives"})
	if unlocked("daily"):
		var off := _tz_offset() * 1000.0
		var day0 := floorf((now + off) / 86400000.0) * 86400000.0 - off
		var evening := day0 + 18.0 * 3600000.0
		var morning := day0 + 34.0 * 3600000.0
		out.append({"id": 2, "at": evening if daily_ready() and evening > now else morning, "key": "notifGift"})
	return out


func tick() -> void:
	if race_can_start():
		race_start()


# ---------------------------------------------------------------- piggy bank
func piggy_open() -> bool:
	return unlocked("piggy")


func piggy_ready() -> bool:
	return int(P().piggy) >= int(live().piggy.min)
