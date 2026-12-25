extends Control
## Douyin container entry scene. Only routes between Feed and Detail scenes
## and forwards host lifecycle events. Never preloads Detail into Feed.

const SCENES := {
	"feed": "res://scenes/feed.tscn",
	"detail": "res://scenes/detail.tscn"
}

var _current: Node = null
var _current_name := ""
var _ready_reported := false

func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	GameState.ensure_started()
	var scene_events = get_node_or_null("/root/DouyinSceneEvents")
	if scene_events != null and scene_events.has_signal("detail_page_ready"):
		scene_events.detail_page_ready.connect(_on_detail_page_ready)
	Dy.on_lifecycle_change(_on_lifecycle)
	# Ensure a scene is mounted even if the host didn't send an explicit init scene.
	if _current_name == "":
		_show_scene("feed")

func _exit_tree() -> void:
	Dy.off_lifecycle_change(_on_lifecycle)

func _on_detail_page_ready() -> void:
	_show_scene("detail")

func _on_lifecycle(state: Dictionary) -> void:
	var kind := String(state.get("type", ""))
	if kind == "hide":
		GameState.set_host_visible(false)
		return
	if kind == "show":
		GameState.set_host_visible(true)
		return
	if kind == "init" or kind == "scene":
		var raw_scene = state.get("scene")
		var target := "feed" if raw_scene == null or String(raw_scene) == "" else String(raw_scene)
		if target != "feed" and target != "detail":
			target = "feed"
		_show_scene(target)

func _show_scene(target: String) -> void:
	if target == _current_name and _current != null:
		return
	if not SCENES.has(target):
		return
	if _current != null:
		remove_child(_current)
		_current.queue_free()
		_current = null
	var packed = load(SCENES[target])
	if packed == null:
		push_error("[Main] 无法加载场景: " + SCENES[target])
		return
	_current = packed.instantiate()
	_current_name = target
	add_child(_current)
	if not _ready_reported:
		_ready_reported = true
		var scene_events = get_node_or_null("/root/DouyinSceneEvents")
		if scene_events != null and scene_events.has_method("report_detail_ready"):
			scene_events.report_detail_ready()
