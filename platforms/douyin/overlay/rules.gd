extends RefCounted

# Douyin formal rules adapter (overrides godot/rules.gd at export time).
# - Formal edition only: dev() is hard-locked false.
# - Zero JavaScriptBridge.eval(), zero rules-dev.txt, zero user:// disk writes.
# - Cloud archive via Dy.load_archive() / Dy.save_archive() with 3s throttling.

const SAVE_INTERVAL_SEC := 3.0

var testing := false
var archive_ready := false
var archive_loading := false
var archive_failed := false
var _saving := false
var _pending_save := ""
var _last_save_msec := -99999
var _flush_scheduled := false

func dev() -> bool:
	return false

func file_path() -> String:
	return "cloud://voyage.json"

func _dy():
	var loop = Engine.get_main_loop()
	if loop == null or loop.root == null:
		return null
	return loop.root.get_node_or_null("Dy")

func start() -> bool:
	var dy_node = _dy()
	if dy_node == null:
		return false
	var env: Dictionary = dy_node.get_env()
	return bool(env.get("isDouyin", false))

func request(op, args = []) -> Dictionary:
	var dy_node = _dy()
	if dy_node == null:
		return {"error": "抖音规则桥未就绪"}
	var line := JSON.stringify({"op": op, "args": args})
	var answer: String = dy_node.call_rules(line)
	var result = JSON.parse_string(answer)
	if not result is Dictionary:
		return {"error": "航海日志无法读取"}
	if result.get("save") and not testing:
		_queue_save(String(result.save))
	result.erase("save")
	return result

func begin(practice = false):
	if practice:
		return {"error": "计分演示仅在开发者版可用"}
	return request("init", ["", false])

func restore_from_cloud(raw: String) -> Dictionary:
	return request("init", [raw, false])

func load_cloud_archive() -> Dictionary:
	if testing or archive_loading:
		return {"ok": false, "skipped": true}
	var dy_node = _dy()
	if dy_node == null:
		archive_failed = true
		return {"ok": false, "exist": false}
	archive_loading = true
	var reply: Dictionary = await dy_node.load_archive()
	archive_loading = false
	if bool(reply.get("ok", false)):
		archive_failed = false
		archive_ready = true
		if bool(reply.get("exist", false)):
			var raw = String(reply.get("data", ""))
			if raw != "" and JSON.parse_string(raw) is Dictionary:
				return {"ok": true, "exist": true, "data": raw}
			# Corrupt cloud save: stay in memory and do not overwrite.
			archive_ready = false
			archive_failed = true
			push_warning("[Dy] 云存档内容无法解析，暂不覆盖写回")
			return {"ok": false, "exist": true, "corrupt": true}
		return {"ok": true, "exist": false}
	archive_failed = true
	var code = str(reply.get("code", ""))
	var logid = str(reply.get("logid", ""))
	push_warning("[Dy] 云存档读取失败 code=%s logid=%s err=%s" % [code, logid, str(reply.get("errMsg", ""))])
	return {"ok": false, "exist": false}

func _queue_save(snapshot: String) -> void:
	_pending_save = snapshot
	if not archive_ready:
		return
	_try_flush_save()

func _try_flush_save() -> void:
	if _saving or _pending_save == "" or not archive_ready:
		return
	var now := Time.get_ticks_msec()
	var elapsed := float(now - _last_save_msec) / 1000.0
	if elapsed < SAVE_INTERVAL_SEC:
		if not _flush_scheduled:
			_flush_scheduled = true
			var wait := maxf(0.1, SAVE_INTERVAL_SEC - elapsed)
			var loop = Engine.get_main_loop()
			if loop != null:
				loop.create_timer(wait).timeout.connect(func():
					_flush_scheduled = false
					_try_flush_save()
				)
		return
	var dy_node = _dy()
	if dy_node == null:
		return
	var payload := _pending_save
	_pending_save = ""
	_saving = true
	_last_save_msec = Time.get_ticks_msec()
	var reply: Dictionary = await dy_node.save_archive(payload)
	_saving = false
	if not bool(reply.get("ok", false)):
		# Keep the latest snapshot for retry on next action or foreground return.
		if _pending_save == "":
			_pending_save = payload
		push_warning("[Dy] 云存档保存失败 code=%s logid=%s err=%s" % [
			str(reply.get("code", "")),
			str(reply.get("logid", "")),
			str(reply.get("errMsg", ""))
		])
	elif _pending_save != "":
		_try_flush_save()

func on_foreground_resume() -> void:
	if _pending_save != "" and archive_ready:
		_try_flush_save()

func stop() -> void:
	pass
