extends RefCounted

# Default desktop and standard Web platform adapter.
# Platform-specific targets (e.g. platforms/douyin/overlay/platform.gd) override
# this file at export time without modifying core gameplay or removing features.

func is_douyin() -> bool:
	return false

func allow_quit() -> bool:
	return true

func allow_text_input() -> bool:
	return true

func requires_gesture_for_audio() -> bool:
	return false

func embedded_stage() -> bool:
	return false

func show_error(host: Node, font: Font, message: String) -> void:
	var prompt = AcceptDialog.new()
	host.add_child(prompt)
	prompt.get_label().add_theme_font_override("font", font)
	prompt.title = "夜航牌局"
	prompt.dialog_text = message
	prompt.confirmed.connect(host.get_tree().quit)
	prompt.popup_centered()
	push_error(message)

func request_quit(tree: SceneTree) -> void:
	tree.quit()

func bind_touch_cancel(callback: Callable):
	if OS.has_feature("web"):
		# Godot Web translates touchcancel to touchend, so cancel any armed port
		# button before the engine receives that synthetic release.
		var canvas = JavaScriptBridge.get_interface("document").getElementById("canvas")
		if canvas:
			var handle = JavaScriptBridge.create_callback(callback)
			canvas.addEventListener("touchcancel", handle, true)
			return handle
	return null

func vibrate_short() -> void:
	pass
