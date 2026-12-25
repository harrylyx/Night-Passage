extends Control
## Douyin Feed scene (portrait). Tap-only instant card preview + single custom
## primary entry button calling Dy.enter_detail(). No popups, drags, or swipes.

const CREAM := Color("fff1cc")
const GOLD := Color("ffd080")
const MINT := Color("7af4de")
const BLUE := Color("85d1f4")
const LIGHT := Color("c6dbe2")
const INK := Color("081b30")
const RED := Color("c14143")
const DARK := Color("122a42")

const SONG := preload("res://fonts/NightPassageSong-Heavy.otf")
const TEXT := preload("res://fonts/NightPassageSong-SemiBold.otf")
const NUM := preload("res://fonts/Fraunces-Black.ttf")
const TIDE := preload("res://tide.gdshader")
const SKY := preload("res://assets/sky.svg")
const SHIP := preload("res://assets/ship.svg")

const SUIT_SYMBOLS := ["♠", "♥", "♣", "♦"]
const RANKS := ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]

var _safe_handle := 0
var _last_snap = null
var _safe_margin: MarginContainer
var _content: VBoxContainer
var _status_label: Label
var _score_label: Label
var _cards_row: HBoxContainer
var _play_btn: Button
var _enter_btn: Button
var _ocean_mat: ShaderMaterial
var _ship_rect: TextureRect

var _selected: Array = []
var _shown_ids: Array = []
var _clock := 0.0
var _wave_energy := 0.0
var _last_result := ""
var _card_buttons: Dictionary = {}
var _entering := false

func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_PASS
	_build_background()
	_build_ui()
	GameState.cloud_loaded.connect(_on_cloud_loaded)
	_safe_handle = Dy.watch_safe_area(_on_safe_area)
	_refresh_from_state()

func _exit_tree() -> void:
	if _safe_handle != 0:
		Dy.unwatch_safe_area(_safe_handle)
		_safe_handle = 0
	if GameState.cloud_loaded.is_connected(_on_cloud_loaded):
		GameState.cloud_loaded.disconnect(_on_cloud_loaded)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_SIZE_CHANGED and is_node_ready():
		_apply_safe_margins(_last_snap)

func _process(delta: float) -> void:
	delta = minf(delta, 0.05)
	if not GameState.host_visible:
		return
	_clock += delta
	_wave_energy = lerpf(_wave_energy, 0.12, 1.0 - exp(-2.5 * delta))
	if _ocean_mat != null:
		_ocean_mat.set_shader_parameter("clock", _clock)
		_ocean_mat.set_shader_parameter("swell", _wave_energy)
		_ocean_mat.set_shader_parameter("front", 0.5 + 0.25 * sin(_clock * 0.4))
		_ocean_mat.set_shader_parameter("quiet", 0.85)
	if _ship_rect != null:
		_ship_rect.rotation = sin(_clock * 0.9) * 0.014

func _build_background() -> void:
	# Full-bleed gradient fills 100% of host viewport with no letterbox bars.
	var bg := TextureRect.new()
	bg.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg.mouse_filter = MOUSE_FILTER_IGNORE
	var grad := GradientTexture2D.new()
	grad.fill_to = Vector2(0.55, 1.0)
	grad.gradient = Gradient.new()
	grad.gradient.colors = PackedColorArray([Color("102c48"), Color("041120")])
	bg.texture = grad
	add_child(bg)

	var sky := TextureRect.new()
	sky.anchor_left = 0.0
	sky.anchor_right = 1.0
	sky.anchor_top = 0.0
	sky.anchor_bottom = 0.40
	sky.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	sky.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	sky.texture = SKY
	sky.modulate = Color(1, 1, 1, 0.78)
	sky.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(sky)

	_ship_rect = TextureRect.new()
	_ship_rect.anchor_left = 0.05
	_ship_rect.anchor_right = 0.95
	_ship_rect.anchor_top = 0.08
	_ship_rect.anchor_bottom = 0.36
	_ship_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_ship_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_ship_rect.texture = SHIP
	_ship_rect.modulate = Color(1, 1, 1, 0.62)
	_ship_rect.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(_ship_rect)

	var seam := TextureRect.new()
	seam.anchor_left = 0.0
	seam.anchor_right = 1.0
	seam.anchor_top = 0.25
	seam.anchor_bottom = 0.44
	seam.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	seam.mouse_filter = MOUSE_FILTER_IGNORE
	var seam_grad := GradientTexture2D.new()
	seam_grad.fill_from = Vector2(0.5, 0.0)
	seam_grad.fill_to = Vector2(0.5, 1.0)
	seam_grad.gradient = Gradient.new()
	seam_grad.gradient.colors = PackedColorArray([Color(0.02, 0.07, 0.13, 0.0), Color(0.02, 0.07, 0.13, 1.0), Color(0.02, 0.07, 0.13, 0.0)])
	seam_grad.gradient.offsets = PackedFloat32Array([0.0, 0.65, 1.0])
	seam.texture = seam_grad
	add_child(seam)

	var sea := ColorRect.new()
	sea.anchor_left = 0.0
	sea.anchor_right = 1.0
	sea.anchor_top = 0.34
	sea.anchor_bottom = 1.0
	sea.mouse_filter = MOUSE_FILTER_IGNORE
	_ocean_mat = ShaderMaterial.new()
	_ocean_mat.shader = TIDE
	_ocean_mat.set_shader_parameter("distant", false)
	_ocean_mat.set_shader_parameter("clock", 0.0)
	_ocean_mat.set_shader_parameter("swell", 0.12)
	_ocean_mat.set_shader_parameter("front", 0.5)
	_ocean_mat.set_shader_parameter("gold", 0.25)
	_ocean_mat.set_shader_parameter("impact", 0.0)
	_ocean_mat.set_shader_parameter("strength", 0.35)
	_ocean_mat.set_shader_parameter("quiet", 0.85)
	sea.material = _ocean_mat
	add_child(sea)

	var veil := ColorRect.new()
	veil.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	veil.color = Color(0.02, 0.07, 0.13, 0.28)
	veil.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(veil)

func _build_ui() -> void:
	_safe_margin = MarginContainer.new()
	_safe_margin.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_safe_margin.mouse_filter = MOUSE_FILTER_PASS
	add_child(_safe_margin)

	_content = VBoxContainer.new()
	_content.alignment = BoxContainer.ALIGNMENT_CENTER
	_content.add_theme_constant_override("separation", 18)
	_content.size_flags_horizontal = SIZE_EXPAND_FILL
	_content.size_flags_vertical = SIZE_EXPAND_FILL
	_content.mouse_filter = MOUSE_FILTER_PASS
	_safe_margin.add_child(_content)

	var title := Label.new()
	title.text = "夜航牌局"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_override("font", SONG)
	title.add_theme_font_size_override("font_size", 46)
	title.add_theme_color_override("font_color", GOLD)
	title.add_theme_color_override("font_shadow_color", Color("04101d"))
	title.add_theme_constant_override("shadow_offset_x", 0)
	title.add_theme_constant_override("shadow_offset_y", 3)
	title.mouse_filter = MOUSE_FILTER_IGNORE
	_content.add_child(title)

	var tag := Label.new()
	tag.text = "点击选牌 · 凑牌型破浪"
	tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tag.add_theme_font_override("font", TEXT)
	tag.add_theme_font_size_override("font_size", 22)
	tag.add_theme_color_override("font_color", LIGHT)
	tag.mouse_filter = MOUSE_FILTER_IGNORE
	_content.add_child(tag)

	_score_label = Label.new()
	_score_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_score_label.add_theme_font_override("font", TEXT)
	_score_label.add_theme_font_size_override("font_size", 22)
	_score_label.add_theme_color_override("font_color", MINT)
	_score_label.mouse_filter = MOUSE_FILTER_IGNORE
	_content.add_child(_score_label)

	_cards_row = HBoxContainer.new()
	_cards_row.alignment = BoxContainer.ALIGNMENT_CENTER
	_cards_row.add_theme_constant_override("separation", 6)
	_cards_row.mouse_filter = MOUSE_FILTER_PASS
	_content.add_child(_cards_row)

	_status_label = Label.new()
	_status_label.text = "点选上方牌面，即时查看牌型与得分"
	_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_status_label.add_theme_font_override("font", TEXT)
	_status_label.add_theme_font_size_override("font_size", 21)
	_status_label.add_theme_color_override("font_color", CREAM)
	_status_label.custom_minimum_size = Vector2(0, 50)
	_status_label.mouse_filter = MOUSE_FILTER_IGNORE
	_content.add_child(_status_label)

	# Secondary in-Feed action: visually subdued compared to the primary CTA.
	var play_wrap := CenterContainer.new()
	play_wrap.mouse_filter = MOUSE_FILTER_PASS
	_content.add_child(play_wrap)

	_play_btn = Button.new()
	_play_btn.text = "先打一手"
	_play_btn.custom_minimum_size = Vector2(204, 68)
	_play_btn.action_mode = BaseButton.ACTION_MODE_BUTTON_PRESS
	_play_btn.add_theme_font_override("font", TEXT)
	_play_btn.add_theme_font_size_override("font_size", 24)
	_play_btn.add_theme_color_override("font_color", BLUE)
	_play_btn.add_theme_color_override("font_disabled_color", Color("95b0be"))
	_play_btn.add_theme_stylebox_override("normal", _box(Color("0b2135cc"), Color("4a7591"), 14, 2))
	_play_btn.add_theme_stylebox_override("hover", _box(Color("12304be0"), BLUE, 14, 2))
	_play_btn.add_theme_stylebox_override("pressed", _box(Color("071828ee"), MINT, 14, 2))
	_play_btn.add_theme_stylebox_override("disabled", _box(Color("091a28aa"), Color("233b4a"), 14, 1))
	_play_btn.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	_play_btn.pressed.connect(_on_quick_play)
	play_wrap.add_child(_play_btn)

	# Spacer separates in-feed secondary button from the single primary CTA.
	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 6)
	spacer.mouse_filter = MOUSE_FILTER_IGNORE
	_content.add_child(spacer)

	var cta_wrap := CenterContainer.new()
	cta_wrap.mouse_filter = MOUSE_FILTER_PASS
	_content.add_child(cta_wrap)

	_enter_btn = Button.new()
	_enter_btn.text = "启航完整牌局"
	_enter_btn.custom_minimum_size = Vector2(288, 76)
	_enter_btn.action_mode = BaseButton.ACTION_MODE_BUTTON_PRESS
	_enter_btn.add_theme_font_override("font", SONG)
	_enter_btn.add_theme_font_size_override("font_size", 29)
	_enter_btn.add_theme_color_override("font_color", INK)
	_enter_btn.add_theme_color_override("font_hover_color", INK)
	_enter_btn.add_theme_color_override("font_pressed_color", INK)
	_enter_btn.add_theme_stylebox_override("normal", _box(Color("e6b963"), Color("fff0c2"), 38, 2))
	_enter_btn.add_theme_stylebox_override("hover", _box(Color("f4ca76"), Color("fff6db"), 38, 2))
	_enter_btn.add_theme_stylebox_override("pressed", _box(Color("c99842"), Color("ffe3a0"), 38, 2))
	_enter_btn.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	_enter_btn.pressed.connect(_on_enter_detail)
	cta_wrap.add_child(_enter_btn)

	_apply_safe_margins(null)

func _box(bg: Color, border: Color, radius: int, width: int) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(width)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 16
	sb.content_margin_right = 16
	sb.content_margin_top = 8
	sb.content_margin_bottom = 8
	return sb

func _on_safe_area(snap) -> void:
	_last_snap = snap
	_apply_safe_margins(snap)

func _apply_safe_margins(snap) -> void:
	if _safe_margin == null:
		return
	var view := get_viewport_rect().size
	if view.x <= 1.0 or view.y <= 1.0:
		view = Vector2(540, 960)
	# Conservative symmetric fallback per container.md when snapshot is absent.
	var side := clampf(view.x * 0.14, 18.0, 90.0)
	var top := view.y * 0.15
	var bottom := view.y * 0.25
	if snap is Dictionary and snap.has("safeArea") and snap.safeArea is Dictionary:
		var sa: Dictionary = snap.safeArea
		var win_w := float(snap.get("windowWidth", sa.get("width", view.x)))
		var win_h := float(snap.get("windowHeight", sa.get("height", view.y)))
		if win_w > 1.0 and win_h > 1.0:
			var sx := view.x / win_w
			var sy := view.y / win_h
			var left_m := maxf(0.0, float(sa.get("left", 0.0)) * sx)
			var right_m := maxf(0.0, (win_w - float(sa.get("right", win_w))) * sx)
			top = maxf(top * 0.65, float(sa.get("top", 0.0)) * sy)
			bottom = maxf(40.0, (win_h - float(sa.get("bottom", win_h))) * sy + 36.0)
			if snap.has("avoidAreas") and snap.avoidAreas is Array:
				for area in snap.avoidAreas:
					if not area is Dictionary:
						continue
					var a_left := float(area.get("left", 0.0)) * sx
					var a_right := float(area.get("right", 0.0)) * sx
					var a_top := float(area.get("top", 0.0)) * sy
					var a_bottom := float(area.get("bottom", 0.0)) * sy
					if a_bottom <= top or a_top >= view.y - bottom:
						continue
					if a_left > view.x * 0.5:
						right_m = maxf(right_m, view.x - a_left + 8.0)
					elif a_right < view.x * 0.5:
						left_m = maxf(left_m, a_right + 8.0)
			side = clampf(maxf(left_m, right_m), 18.0, view.x * 0.22)
	_safe_margin.add_theme_constant_override("margin_left", int(side))
	_safe_margin.add_theme_constant_override("margin_right", int(side))
	_safe_margin.add_theme_constant_override("margin_top", int(top))
	_safe_margin.add_theme_constant_override("margin_bottom", int(bottom))

func _on_cloud_loaded(_data: Dictionary) -> void:
	_selected.clear()
	_refresh_from_state()

func _refresh_from_state() -> void:
	var data: Dictionary = GameState.get_state()
	if data.is_empty() or not data.has("g"):
		return
	var g: Dictionary = data.g
	var leg := int(g.get("leg", 0)) + 1
	var score := int(g.get("score", 0))
	var goal := int(g.get("goal", 1))
	_score_label.text = "第 %d 段 · %d / %d 分" % [leg, score, goal]

	# Clear old cards and build up to 5 crisp tappable cards from the real hand.
	for child in _cards_row.get_children():
		child.queue_free()
	_card_buttons.clear()
	_shown_ids.clear()

	var hand_ids: Array = g.get("hand", [])
	var deck: Array = g.get("deck", [])
	var count := mini(5, hand_ids.size())
	var next_selected: Array = []
	for i in count:
		var cid := int(hand_ids[i])
		if cid < 0 or cid >= deck.size():
			continue
		_shown_ids.append(cid)
		if cid in _selected:
			next_selected.append(cid)
		var card: Dictionary = deck[cid]
		var suit := int(card.get("s", 0))
		var rank := int(card.get("r", 1))
		var btn := _make_card_button(cid, suit, rank, cid in next_selected)
		_cards_row.add_child(btn)
		_card_buttons[cid] = btn
	_selected = next_selected
	_update_preview(g)

func _make_card_button(cid: int, suit: int, rank: int, is_selected: bool) -> Button:
	var btn := Button.new()
	var suit_char: String = SUIT_SYMBOLS[clampi(suit, 0, 3)]
	var rank_str: String = RANKS[clampi(rank, 0, 13)]
	btn.text = "%s\n%s" % [rank_str, suit_char]
	btn.custom_minimum_size = Vector2(66, 102)
	btn.action_mode = BaseButton.ACTION_MODE_BUTTON_PRESS
	btn.add_theme_font_override("font", SONG)
	btn.add_theme_font_size_override("font_size", 24)
	var is_red := suit == 1 or suit == 3
	var fg := RED if is_red else INK
	btn.add_theme_color_override("font_color", fg)
	btn.add_theme_color_override("font_hover_color", fg)
	btn.add_theme_color_override("font_pressed_color", fg)
	var border := GOLD if is_selected else Color("6a8090")
	var bg := Color("fff8e3") if is_selected else CREAM
	var sb := _box(bg, border, 10, 4 if is_selected else 2)
	sb.content_margin_left = 4
	sb.content_margin_right = 4
	btn.add_theme_stylebox_override("normal", sb)
	btn.add_theme_stylebox_override("hover", sb)
	btn.add_theme_stylebox_override("pressed", sb)
	btn.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	btn.position.y = -10 if is_selected else 0
	btn.pressed.connect(_on_card_tap.bind(cid))
	return btn

func _on_card_tap(cid: int) -> void:
	Dy.vibrate_short()
	_last_result = ""
	if cid in _selected:
		_selected.erase(cid)
	elif _selected.size() < 5:
		_selected.append(cid)
	_wave_energy = maxf(_wave_energy, 0.35)
	_refresh_from_state()

func _update_preview(g: Dictionary) -> void:
	var status := String(g.get("status", "play"))
	if status != "play":
		_play_btn.disabled = true
		_status_label.text = "本段已结航 · 点下方进入完整牌局"
		return
	if _selected.is_empty():
		_play_btn.disabled = true
		_status_label.text = _last_result if _last_result != "" else "点选上方牌面，即时查看牌型与得分"
		return
	var r: Dictionary = GameState.peek(_selected, false)
	var pv = r.get("preview")
	if pv is Dictionary and not pv.get("err", false):
		_play_btn.disabled = false
		_status_label.text = "%s · 预计 +%s 分" % [String(pv.get("name", "牌型")), String(pv.get("total", "0"))]
	else:
		_play_btn.disabled = true
		_status_label.text = "再选一张看看更好的组合"

func _on_quick_play() -> void:
	if _selected.is_empty():
		return
	Dy.vibrate_short()
	var res: Dictionary = GameState.command("play", [_selected, false])
	if res.has("error"):
		_last_result = String(res.error)
		_refresh_from_state()
		return
	_wave_energy = 0.72
	var hand_info = res.get("hand")
	if hand_info is Dictionary:
		_last_result = "打出了 %s，获得 +%s 分" % [String(hand_info.get("name", "一手")), String(hand_info.get("total", "0"))]
	else:
		_last_result = "出牌完成！"
	_selected.clear()
	_refresh_from_state()

func _on_enter_detail() -> void:
	if _entering:
		return
	_entering = true
	Dy.vibrate_short()
	var ok := Dy.enter_detail()
	if not ok:
		_entering = false
		_status_label.text = "正在打开完整牌局…"
