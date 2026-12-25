extends Control
## Douyin Detail scene. Renders a seamless full-bleed deep-sea backdrop and mounts
## the full formal table.gd centered inside the host safe area with shared GameState.

const TABLE_W := 540.0
const MIN_STAGE_H := 815.0
const MAX_STAGE_H := 1100.0
const TableScript := preload("res://table.gd")

var _safe_handle := 0
var _last_snap = null
var _table = null

func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_build_backdrop()
	GameState.ensure_started()
	_table = TableScript.new()
	_table.size = Vector2(TABLE_W, 960.0)
	_table.external_rules = GameState.rules
	_table.external_state = GameState.get_state()
	add_child(_table)
	_table.paused_by_host = not GameState.host_visible
	_table.fx.set_suspended(not GameState.host_visible)
	GameState.cloud_loaded.connect(_on_cloud_loaded)
	GameState.visibility_changed.connect(_on_visibility_changed)
	_safe_handle = Dy.watch_safe_area(_on_safe_area)
	_layout_table(_last_snap)

func _exit_tree() -> void:
	# Persist latest in-memory state back to shared GameState when returning to Feed.
	if _table != null and _table.state is Dictionary and not _table.state.is_empty():
		GameState.data = _table.state
	if _safe_handle != 0:
		Dy.unwatch_safe_area(_safe_handle)
		_safe_handle = 0
	if GameState.cloud_loaded.is_connected(_on_cloud_loaded):
		GameState.cloud_loaded.disconnect(_on_cloud_loaded)
	if GameState.visibility_changed.is_connected(_on_visibility_changed):
		GameState.visibility_changed.disconnect(_on_visibility_changed)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_SIZE_CHANGED and is_node_ready():
		_layout_table(_last_snap)

func _build_backdrop() -> void:
	var bg := TextureRect.new()
	bg.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.mouse_filter = MOUSE_FILTER_IGNORE
	var grad := GradientTexture2D.new()
	grad.fill_to = Vector2(0.55, 1.0)
	grad.gradient = Gradient.new()
	grad.gradient.colors = PackedColorArray([Color("112c46"), Color("061526")])
	bg.texture = grad
	add_child(bg)

func _on_safe_area(snap) -> void:
	_last_snap = snap
	_layout_table(snap)

func _layout_table(snap) -> void:
	if _table == null:
		return
	var view := get_viewport_rect().size
	if view.x <= 1.0 or view.y <= 1.0:
		view = Vector2(TABLE_W, 960.0)
	# table.gd already has 16px internal side padding, so only reserve side
	# space when an avoidArea actually overlaps the middle band.
	var top_m := view.y * 0.11
	var bottom_m := view.y * 0.04
	var side_m := 0.0
	if snap is Dictionary and snap.has("safeArea") and snap.safeArea is Dictionary:
		var sa: Dictionary = snap.safeArea
		var win_w := float(snap.get("windowWidth", sa.get("width", view.x)))
		var win_h := float(snap.get("windowHeight", sa.get("height", view.y)))
		if win_w > 1.0 and win_h > 1.0:
			var sx := view.x / win_w
			var sy := view.y / win_h
			top_m = maxf(0.0, float(sa.get("top", 0.0)) * sy)
			bottom_m = maxf(8.0, (win_h - float(sa.get("bottom", win_h))) * sy)
			if snap.has("avoidAreas") and snap.avoidAreas is Array:
				for area in snap.avoidAreas:
					if not area is Dictionary:
						continue
					var a_left := float(area.get("left", 0.0)) * sx
					var a_right := float(area.get("right", 0.0)) * sx
					var a_top := float(area.get("top", 0.0)) * sy
					var a_bottom := float(area.get("bottom", 0.0)) * sy
					if a_bottom <= top_m or a_top >= view.y - bottom_m:
						continue
					if a_left > view.x * 0.5:
						side_m = maxf(side_m, maxf(0.0, view.x - a_left))
					elif a_right < view.x * 0.5:
						side_m = maxf(side_m, maxf(0.0, a_right))
	var avail_w := maxf(180.0, view.x - side_m * 2.0)
	var avail_h := maxf(320.0, view.y - top_m - bottom_m)
	# Width-first elastic layout: keep 100% width on phones (16:9 .. 21:9) and
	# flex stage height to fill available safe area vertically.
	var s := avail_w / TABLE_W
	var logical_h := avail_h / s
	var stage_h := clampf(logical_h, MIN_STAGE_H, MAX_STAGE_H)
	if logical_h < MIN_STAGE_H:
		s = avail_h / MIN_STAGE_H
		stage_h = MIN_STAGE_H
	_table.set_stage_height(stage_h)
	_table.scale = Vector2(s, s)
	_table.position = Vector2(
		(view.x - TABLE_W * s) * 0.5,
		top_m + (avail_h - stage_h * s) * 0.5
	)
	var bleed_l: float = float(_table.position.x) / s
	var bleed_t: float = float(_table.position.y) / s
	var bleed_r: float = (view.x - (float(_table.position.x) + TABLE_W * s)) / s
	var bleed_b: float = (view.y - (float(_table.position.y) + stage_h * s)) / s
	_table.set_stage_bleed(bleed_l, bleed_t, bleed_r, bleed_b)

func _on_cloud_loaded(data: Dictionary) -> void:
	if _table != null and not GameState.dirty_by_user and not data.is_empty():
		_table.meta = data.meta
		_table.apply_state(data)

func _on_visibility_changed(visible: bool) -> void:
	if _table == null:
		return
	_table.paused_by_host = not visible
	_table.fx.set_suspended(not visible)
