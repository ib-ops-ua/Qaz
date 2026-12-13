## Compact, versioned save tail. Calendar keys use local dates, never elapsed hours.
extends RefCounted

const DAY = 0
const VISITS = 1
const STARS = 2
const BOLTS = 3
const SOUND = 4
const GROWTH = 5
const BEST = 6
const TREES = 7

static func initial() -> Array:
	return [0,0,0,0,1,0,0,0]

static func valid(a: Array) -> bool:
	return a.size()==8 and a[5]>=0 and a[5]<=99 and a[6]>=a[5] and a[6]<=99 and a[7]>=0 and a[7]<=4000000 and a[0]>=0 and a[0]<=99991231 and a[1]>=0 and a[1]<=4000000 and a[2]>=0 and a[2]<=10000000000 and a[3]>=0 and a[3]<=6 and a[4] in [0,1]

static func today() -> int:
	var date := Time.get_date_dict_from_system()
	return int(Time.get_unix_time_from_datetime_dict(date)/86400)

## A rollback, duplicate callback or skipped date never pays twice or resets visits.
static func visit(a: Array, day: int) -> bool:
	if day<=a[DAY]:
		return false
	a[GROWTH] = a[GROWTH]+1 if day==a[DAY]+1 and a[GROWTH]<99 else 1
	a[BEST] = maxi(a[BEST],a[GROWTH])
	if a[GROWTH]==99:
		a[TREES] += 1
	a[DAY] = day
	a[STARS] += 10+5*(a[VISITS]%7)
	a[VISITS] += 1
	a[BOLTS] = 0
	return true

## Shuffle six unique numbers identically on both platforms.
static func order(day: int) -> Array:
	var rng := day%65536
	var numbers := [1,2,3,4,5,6]
	for i in range(5,0,-1):
		rng = (rng*25173+13849)%65536
		var j := rng%(i+1)
		var n = numbers[j]
		numbers[j] = numbers[i]
		numbers[i] = n
	return numbers

static func turn(a: Array, slot: int) -> bool:
	if slot<0 or slot>=6 or order(a[DAY])[slot]!=a[BOLTS]+1:
		return false
	a[BOLTS] += 1
	if a[BOLTS]==6:
		a[STARS] += 15
	return true
