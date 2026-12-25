extends Node
## Shared formal voyage state across Feed and Detail scenes.

signal cloud_loaded(data: Dictionary)
signal visibility_changed(visible: bool)

var rules = preload("res://rules.gd").new()
var data: Dictionary = {}
var started := false
var dirty_by_user := false
var host_visible := true
var _cloud_requested := false

func ensure_started() -> bool:
	if started and not data.is_empty():
		return true
	if not rules.start():
		push_error("[GameState] 正式版规则桥启动失败")
		return false
	var init_data: Dictionary = rules.begin(false)
	if init_data.has("error"):
		push_error("[GameState] " + String(init_data.error))
		return false
	data = init_data
	started = true
	if not _cloud_requested:
		_cloud_requested = true
		call_deferred("_sync_cloud_async")
	return true

func get_state() -> Dictionary:
	ensure_started()
	return data

func command(op: String, args = []) -> Dictionary:
	ensure_started()
	var result: Dictionary = rules.request(op, args)
	if not result.has("error"):
		dirty_by_user = true
		data = result
	return result

func peek(selection: Array, boost: bool = false) -> Dictionary:
	ensure_started()
	return rules.request("peek", [selection, boost])

func set_host_visible(visible: bool) -> void:
	host_visible = visible
	visibility_changed.emit(visible)
	if visible and started:
		if rules.archive_failed and not rules.archive_ready:
			call_deferred("_sync_cloud_async")
		else:
			rules.on_foreground_resume()

func _sync_cloud_async() -> void:
	var reply: Dictionary = await rules.load_cloud_archive()
	if bool(reply.get("ok", false)) and bool(reply.get("exist", false)):
		var raw := String(reply.get("data", ""))
		if not dirty_by_user and raw != "":
			var restored: Dictionary = rules.restore_from_cloud(raw)
			if not restored.has("error"):
				data = restored
				cloud_loaded.emit(data)
