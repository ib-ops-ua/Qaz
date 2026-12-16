# ============================================================
# PROJECT: Смачний пікнік · Під ліщиною
# MODULE: Phone reminders
# FILE: src/remind.gd
#
# PURPOSE:
# Schedules local notifications ("lives are full", "the daily gift is
# waiting") when the game goes to the background and cancels them when
# it comes back. Works through the free Notification Scheduler plugin
# (MIT, godot-mobile-plugins/godot-notification-scheduler). Without the
# plugin (desktop, CI, a plain APK) every call quietly does nothing.
#
# IMPORTANT: not tested on a phone yet; see NOTIFICATIONS.md.
# ============================================================
class_name Remind
extends RefCounted

const CHANNEL := "picnic"
const ICON := "ic_notification"
const IDS := [1, 2]

var main
var node: Node = null
var data_cls = null
var channel_cls = null


func _init(m) -> void:
	main = m
	var classes := {}
	for c in ProjectSettings.get_global_class_list():
		classes[String(c["class"])] = String(c.path)
	if not (classes.has("NotificationScheduler") and classes.has("NotificationData")):
		return
	node = load(classes.NotificationScheduler).new()
	main.add_child(node)
	data_cls = load(classes.NotificationData)
	if classes.has("NotificationChannel"):
		channel_cls = load(classes.NotificationChannel)
	if node.has_method("create_notification_channel") and channel_cls != null:
		var ch = channel_cls.new()
		ch.set_id(CHANNEL)
		ch.set_name(main.T("title"))
		ch.set_description(main.T("reminders"))
		node.create_notification_channel(ch)


func available() -> bool:
	return node != null


## True when the phone lets the game post notifications.
func allowed() -> bool:
	if node == null:
		return false
	if node.has_method("has_post_notifications_permission"):
		return bool(node.has_post_notifications_permission())
	return true


## Asks the phone for permission; only from a tap in the settings.
func ask() -> void:
	if node != null and not allowed() and node.has_method("request_post_notifications_permission"):
		node.request_post_notifications_permission()


## list: [{id, at (ms), key}] from Live.reminders().
func schedule(list: Array) -> void:
	if node == null or not allowed():
		return
	cancel_all()
	var now: float = main.ms_now()
	for r in list:
		var delay := int((float(r.at) - now) / 1000.0)
		if delay < 60:
			continue
		var d = data_cls.new()
		d.set_id(int(r.id))
		d.set_channel_id(CHANNEL)
		d.set_title(main.T("title"))
		d.set_content(main.T(String(r.key)))
		d.set_small_icon_name(ICON)
		d.set_delay(delay)
		node.schedule(d)


func cancel_all() -> void:
	if node == null or not node.has_method("cancel"):
		return
	for id in IDS:
		node.cancel(id)
