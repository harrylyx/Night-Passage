extends RefCounted

# Douyin Mini-Game platform adapter (overrides godot/platform.gd at export time).
# Zero quit(), zero AcceptDialog, zero DOM document access, zero free text input.

func is_douyin() -> bool:
	return true

func allow_quit() -> bool:
	return false

func allow_text_input() -> bool:
	return false

func requires_gesture_for_audio() -> bool:
	return true

func embedded_stage() -> bool:
	return true

func show_error(host: Node, font: Font, message: String) -> void:
	push_error(message)
	if host == null:
		return
	var existing = host.get_node_or_null("DouyinErrorCard")
	if existing:
		existing.queue_free()
	var card := PanelContainer.new()
	card.name = "DouyinErrorCard"
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color("0c2235f0")
	sb.border_color = Color("d8a95d")
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(20)
	card.add_theme_stylebox_override("panel", sb)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 12)
	card.add_child(col)
	var label := Label.new()
	label.text = message
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if font != null:
		label.add_theme_font_override("font", font)
	label.add_theme_font_size_override("font_size", 20)
	label.add_theme_color_override("font_color", Color("fff1cc"))
	col.add_child(label)
	var btn := Button.new()
	btn.text = "知道了"
	btn.custom_minimum_size = Vector2(180, 64)
	if font != null:
		btn.add_theme_font_override("font", font)
	btn.add_theme_font_size_override("font_size", 20)
	btn.pressed.connect(card.queue_free)
	col.add_child(btn)
	card.position = Vector2(60, 320)
	card.size = Vector2(420, 0)
	host.add_child(card)

func request_quit(_tree: SceneTree) -> void:
	pass

func bind_touch_cancel(callback: Callable):
	var dy_node = Engine.get_main_loop().root.get_node_or_null("Dy") if Engine.get_main_loop() else null
	if dy_node != null and dy_node.has_method("on_touch_cancel"):
		return dy_node.on_touch_cancel(callback)
	return null

func vibrate_short() -> void:
	var dy_node = Engine.get_main_loop().root.get_node_or_null("Dy") if Engine.get_main_loop() else null
	if dy_node != null and dy_node.has_method("vibrate_short"):
		dy_node.vibrate_short()
