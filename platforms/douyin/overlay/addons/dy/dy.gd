extends Node
## Douyin host bridge autoload (Dy). Talks to globalThis.__nightDouyin without
## referencing tt directly or calling JavaScriptBridge.eval().

var _bridge = null
var _safe_js_cbs = {}
var _lifecycle_js_cbs = {}
var _lifecycle_targets = {}
var _touch_cancel_js_cbs = {}
var _next_local_id := 1
var _archive_seq := 0
var _archive_results = {}

signal _archive_done(seq: int)

func _ready() -> void:
	_ensure_bridge()

func _ensure_bridge():
	if _bridge != null:
		return _bridge
	if OS.has_feature("web"):
		_bridge = JavaScriptBridge.get_interface("__nightDouyin")
	return _bridge

func available() -> bool:
	var b = _ensure_bridge()
	return b != null and bool(b.available())

func get_env() -> Dictionary:
	var b = _ensure_bridge()
	if b == null:
		return {"hasDy": false, "isDouyin": false}
	var parsed = JSON.parse_string(String(b.getEnv()))
	return parsed if parsed is Dictionary else {"hasDy": false, "isDouyin": false}

func call_rules(line: String) -> String:
	var b = _ensure_bridge()
	if b == null:
		return JSON.stringify({"error": "抖音规则桥未就绪"})
	return String(b.callRules(line))

func watch_safe_area(callable: Callable) -> int:
	var b = _ensure_bridge()
	if b == null:
		callable.call(null)
		return 0
	var cb = JavaScriptBridge.create_callback(func(args):
		var raw = String(args[0]) if args.size() > 0 else "null"
		var parsed = JSON.parse_string(raw) if raw != "null" and raw != "" else null
		callable.call(parsed)
	)
	var handle := int(b.watchSafeArea(cb))
	if handle != 0:
		_safe_js_cbs[handle] = cb
	return handle

func unwatch_safe_area(handle: int) -> void:
	if handle == 0:
		return
	var b = _ensure_bridge()
	if b != null:
		b.unwatchSafeArea(handle)
	_safe_js_cbs.erase(handle)

func on_lifecycle_change(callable: Callable) -> void:
	var key := callable.get_object_id() * 100000 + hash(callable.get_method())
	if _lifecycle_targets.has(key):
		return
	var b = _ensure_bridge()
	if b == null:
		callable.call({"type": "init", "visible": true, "scene": "feed"})
		return
	var cb = JavaScriptBridge.create_callback(func(args):
		var raw = String(args[0]) if args.size() > 0 else "{}"
		var parsed = JSON.parse_string(raw)
		if parsed is Dictionary:
			callable.call(parsed)
	)
	var handle := int(b.onLifecycleChange(cb))
	_lifecycle_targets[key] = handle
	if handle != 0:
		_lifecycle_js_cbs[handle] = cb

func off_lifecycle_change(callable: Callable) -> void:
	var key := callable.get_object_id() * 100000 + hash(callable.get_method())
	if not _lifecycle_targets.has(key):
		return
	var handle := int(_lifecycle_targets[key])
	_lifecycle_targets.erase(key)
	var b = _ensure_bridge()
	if b != null and handle != 0:
		b.offLifecycleChange(handle)
	_lifecycle_js_cbs.erase(handle)

func enter_detail() -> bool:
	var b = _ensure_bridge()
	if b == null:
		return false
	return bool(b.enterDetail())

func vibrate_short() -> void:
	var b = _ensure_bridge()
	if b != null:
		b.vibrateShort()

func on_touch_cancel(callable: Callable) -> int:
	var b = _ensure_bridge()
	if b == null:
		return 0
	var cb = JavaScriptBridge.create_callback(func(_args):
		callable.call([])
	)
	var handle := int(b.onTouchCancel(cb))
	if handle != 0:
		_touch_cancel_js_cbs[handle] = cb
	return handle

func off_touch_cancel(handle: int) -> void:
	if handle == 0:
		return
	var b = _ensure_bridge()
	if b != null:
		b.offTouchCancel(handle)
	_touch_cancel_js_cbs.erase(handle)

func load_archive() -> Dictionary:
	var b = _ensure_bridge()
	if b == null:
		return {"ok": false, "exist": false, "errMsg": "unavailable"}
	_archive_seq += 1
	var seq := _archive_seq
	var cb = JavaScriptBridge.create_callback(func(args):
		var raw = String(args[0]) if args.size() > 0 else "{}"
		var parsed = JSON.parse_string(raw)
		_archive_results[seq] = parsed if parsed is Dictionary else {"ok": false, "exist": false}
		_archive_done.emit(seq)
	)
	b.loadArchive(cb)
	while not _archive_results.has(seq):
		await _archive_done
	var result: Dictionary = _archive_results[seq]
	_archive_results.erase(seq)
	return result

func save_archive(text: String) -> Dictionary:
	var b = _ensure_bridge()
	if b == null:
		return {"ok": false, "errMsg": "unavailable"}
	_archive_seq += 1
	var seq := _archive_seq
	var cb = JavaScriptBridge.create_callback(func(args):
		var raw = String(args[0]) if args.size() > 0 else "{}"
		var parsed = JSON.parse_string(raw)
		_archive_results[seq] = parsed if parsed is Dictionary else {"ok": false}
		_archive_done.emit(seq)
	)
	b.saveArchive(text, cb)
	while not _archive_results.has(seq):
		await _archive_done
	var result: Dictionary = _archive_results[seq]
	_archive_results.erase(seq)
	return result
