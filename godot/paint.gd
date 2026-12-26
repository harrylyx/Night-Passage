extends Control
const CREAM = Color("fff1cc")
const GOLD = Color("ffd080")
const MINT = Color("7af4de")
const BLUE = Color("85d1f4")
const LIGHT = Color("b7d2d9")
const INK = Color("081b30")
const RED = Color("c14143")
const DARK = Color("152f4d")
const HAIR = Color("527285")
const NUM = preload("res://fonts/Fraunces-Black.ttf")
const SONG = preload("res://fonts/NightPassageSong-Heavy.otf")
const TEXT = preload("res://fonts/NightPassageSong-SemiBold.otf")
const GearArt = preload("res://gear_art.gd")
const Grade = preload("res://trinkets.gd")
const EYE = preload("res://assets/helm.svg")
const TIDE = preload("res://tide.gdshader")
const SHOCKWAVE = preload("res://shockwave.gdshader")
const SUITS = [
	"M50 5C41 22 7 38 7 61C7 85 39 87 48 67Q46 87 30 94H70Q54 87 52 67C61 87 93 85 93 61C93 38 59 22 50 5Z",
	"M50 25C35 -1 5 8 5 34Q5 55 50 93Q95 55 95 34C95 8 65 -1 50 25Z",
	"M41 42C15 21 39 5 50 5S85 21 59 42C92 24 107 76 74 79Q60 80 52 66Q54 87 70 94H30Q46 87 48 66Q40 80 26 79C-7 76 8 24 41 42Z",
	"M50 3L87 50L50 97L13 50Z"]
var engravings
var tex = {}
var styles = {}
var ship
var surf
var ocean
var sky
var shade
var latin
var small
var big
var shake_offset = Vector2.ZERO
var bg_nodes = []
var bg_rect: TextureRect
var ocean_rect: ColorRect
var surf_rect: ColorRect
var _last_water_rect: ColorRect
var stage_height := 960.0
var vfx_add: Control
var score_fg: Control
var shock_rect: ColorRect
var shock_mat: ShaderMaterial

func behind(node, bounds):
	node.position = bounds.position
	node.size = bounds.size
	node.mouse_filter = MOUSE_FILTER_IGNORE
	node.show_behind_parent = true
	add_child(node)
	return node

func record_bg(node, base):
	bg_nodes.append([node, base])
	return node

func apply_shake(offset: Vector2):
	shake_offset = offset
	for entry in bg_nodes:
		entry[0].position = entry[1] + offset

func picture(img, bounds):
	var node = TextureRect.new()
	node.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	node.texture = img
	return behind(node,bounds)

func water(bounds, distant):
	var node = behind(ColorRect.new(),bounds)
	_last_water_rect = node
	record_bg(node, bounds.position)
	node.material = ShaderMaterial.new()
	node.material.shader = TIDE
	node.material.set_shader_parameter("distant",distant)
	return node.material

func set_bg_bounds(node: Control, bounds: Rect2):
	node.position = bounds.position
	node.size = bounds.size
	for entry in bg_nodes:
		if entry[0] == node:
			entry[1] = bounds.position
			break

func setup_art():
	engravings = JSON.parse_string(FileAccess.get_file_as_string("res://assets/engravings.json"))
	latin = ThemeDB.fallback_font
	small = TEXT
	big = SONG
	small.fallbacks = [latin]
	big.fallbacks = [latin]
	# Fraunces is a ranks-and-digits subset. Keep exponents in the packaged fonts.
	NUM.set_fallbacks([big])
	var frame = Rect2(16,65,508,222)
	var bg = GradientTexture2D.new()
	bg.fill_to = Vector2(.55,1)
	bg.gradient = Gradient.new()
	bg.gradient.colors = PackedColorArray([Color("112c46"),Color("061526")])
	bg_rect = picture(bg,Rect2(-24,-24,588,1008))
	sky = record_bg(picture(preload("res://assets/sky.svg"),frame),frame.position)
	ship = picture(preload("res://assets/ship.svg"),frame)
	ship.pivot_offset = Vector2(380,164)
	ocean = water(Rect2(16,181,508,106),true)
	ocean_rect = _last_water_rect
	shade = record_bg(picture(preload("res://assets/shade.svg"),frame),frame.position)
	surf = water(Rect2(16,428,508,122),false)
	surf_rect = _last_water_rect

func set_embedded_stage(enabled: bool):
	if bg_rect:
		bg_rect.visible = not enabled

func setup_vfx_overlays(add_draw_callable: Callable, fg_draw_callable: Callable = Callable()):
	vfx_add = Control.new()
	vfx_add.position = Vector2.ZERO
	vfx_add.size = Vector2(540,960)
	vfx_add.mouse_filter = MOUSE_FILTER_IGNORE
	var mat = CanvasItemMaterial.new()
	mat.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	vfx_add.material = mat
	vfx_add.draw.connect(add_draw_callable)
	add_child(vfx_add)
	if fg_draw_callable.is_valid():
		score_fg = Control.new()
		score_fg.position = Vector2.ZERO
		score_fg.size = Vector2(540,960)
		score_fg.mouse_filter = MOUSE_FILTER_IGNORE
		score_fg.draw.connect(fg_draw_callable)
		add_child(score_fg)
	shock_rect = ColorRect.new()
	shock_rect.position = Vector2.ZERO
	shock_rect.size = Vector2(540,960)
	shock_rect.mouse_filter = MOUSE_FILTER_IGNORE
	shock_mat = ShaderMaterial.new()
	shock_mat.shader = SHOCKWAVE
	shock_rect.material = shock_mat
	shock_rect.visible = false
	add_child(shock_rect)

func vfx_tex(kind: String) -> ImageTexture:
	var key = "vfx_" + kind
	if tex.has(key): return tex[key]
	var w = 64
	var h = 64
	if kind == "drop":
		w = 64
		h = 28
	elif kind == "crescent":
		w = 128
		h = 64
	var img = Image.create(w, h, false, Image.FORMAT_RGBA8)
	for py in h:
		for px in w:
			var u = (float(px) + 0.5) / float(w)
			var v = (float(py) + 0.5) / float(h)
			var a = 0.0
			if kind == "glow":
				var dx = u * 2.0 - 1.0
				var dy = v * 2.0 - 1.0
				var r = sqrt(dx * dx + dy * dy)
				a = pow(maxf(0.0, 1.0 - r), 2.3)
			elif kind == "drop":
				var cx = u - 0.68
				var rx = 0.28 if cx >= 0.0 else 0.62
				var cy = (v - 0.5) * 2.0
				var half_h = lerpf(0.06, 0.92, pow(clampf(u / 0.72, 0.0, 1.0), 0.55)) if u < 0.72 else sqrt(maxf(0.0, 1.0 - pow((u - 0.72) / 0.26, 2.0))) * 0.92
				var ny = absf(cy) / maxf(half_h, 0.01)
				var edge = clampf(1.0 - ny, 0.0, 1.0)
				var tip = smoothstep(0.02, 0.22, u) * (1.0 - smoothstep(0.92, 1.0, u))
				a = pow(edge, 1.35) * tip * clampf(1.0 - absf(cx) / (rx * 1.4) * 0.25, 0.0, 1.0)
			elif kind == "crescent":
				var x = u * 2.0 - 1.0
				var arch = (1.0 - x * x) * 0.64
				var inner = (1.0 - x * x) * 0.42 - 0.08
				var y = 1.0 - v
				var span = maxf(0.0, 1.0 - x * x)
				var thick = 0.04 + 0.28 * span
				var d = y - (arch + 0.14)
				if d < 0.0 and d > -thick:
					var f = 1.0 - absf(d + thick * 0.35) / (thick * 0.72)
					a = pow(clampf(f, 0.0, 1.0), 1.4) * pow(span, 0.45)
				elif y > inner + 0.14 and y < arch + 0.14:
					a = 0.18 * span * smoothstep(inner + 0.14, arch + 0.14, y)
			img.set_pixel(px, py, Color(1.0, 1.0, 1.0, clampf(a, 0.0, 1.0)))
	tex[key] = ImageTexture.create_from_image(img)
	return tex[key]

func svg(key,source):
	if key not in tex:
		var img = Image.new()
		img.load_svg_from_string(source)
		tex[key] = ImageTexture.create_from_image(img)
	return tex[key]

func gear_stamp(key: String, tier: int):
	var id = "gear/%s/%d" % [key,tier]
	if not tex.has(id):
		var illustration = GearArt.illustration(key)
		svg(id,Grade.compose(illustration,tier))
	return tex[id]

func symbol(key,center,side,tint=GOLD):
	if key not in tex:
		svg(key,'<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24"><path fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="'+engravings.paths[key]+'"/></svg>')
	draw_texture_rect(tex[key],Rect2(center-Vector2.ONE*side*.5,Vector2.ONE*side),false,tint)

func suit_texture(i):
	var key = "pip"+str(int(i))
	if key not in tex:
		svg(key,'<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 100 100"><path fill="white" d="'+SUITS[int(i)]+'"/></svg>')
	return tex[key]

func pip(i,center,side,col):
	draw_texture_rect(suit_texture(i),Rect2(center-Vector2.ONE*side*.5,Vector2.ONE*side),false,col)

func box(rect,fill,border=Color.TRANSPARENT,radius=7,width=1):
	var key = [fill,border,radius,width]
	if key not in styles:
		var st = StyleBoxFlat.new()
		st.bg_color = fill
		st.border_color = border
		st.set_corner_radius_all(radius)
		st.set_border_width_all(0 if border.a==0 else width)
		styles[key] = st
	draw_style_box(styles[key],rect)

func baseline_offset(font,sz):
	if font==NUM:
		# The taller fallback must not shift every numeral, price and card rank.
		var server=TextServerManager.get_primary_interface()
		var face=NUM.get_rids()[0]
		return (server.font_get_ascent(face,sz)-server.font_get_descent(face,sz))*.5
	return (font.get_ascent(sz)-font.get_descent(sz))*.5

func label(s,x,y,w,sz,c=CREAM,font=null,align=HORIZONTAL_ALIGNMENT_CENTER):
	if not font: font = big
	s = str(s)
	var length = font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x
	if length>w: sz = maxi(10,int(sz*w/length))
	var dy = baseline_offset(font,sz)
	draw_string(font,Vector2(x,round(y+dy)),s,align,w,sz,c)

func rule(a,b,c=HAIR,width=1.):
	draw_line(a,b,c,width,true)

func jewel(p,r,c=GOLD):
	draw_colored_polygon(PackedVector2Array([p+Vector2(0,-r),p+Vector2(r*.73,0),p+Vector2(0,r),p-Vector2(r*.73,0)]),c)

func glint(p,r,c):
	if r<.5:return # Subpixel tips can collapse to the same vertex at the end of a fade.
	var pts = PackedVector2Array()
	for i in 8:
		pts.append(p+Vector2(0,r*(.23 if i%2 else 1.)).rotated(i*PI/4.))
	draw_colored_polygon(pts,c)

func trim(rect,c=GOLD):
	draw_rect(rect,c,false,1.)
	for x in [-1,1]:
		for y in [-1,1]:
			var p = rect.get_center()+rect.size*Vector2(x,y)*.5
			rule(p-Vector2(14*x,0),p-Vector2(0,14*y),c,1.)
			jewel(p-Vector2(5*x,5*y),3,c)

func rank_of(r):
	return ["J","Q","K","A"][int(r)-11] if r>10 else str(int(r))

func normal():
	draw_set_transform(shake_offset)

func xform(pos: Vector2, rot := 0.0, scl := Vector2.ONE):
	draw_set_transform(pos + shake_offset, rot, scl)

var last_region=-1
var last_ship=-1
var regions

func scenery(region,vessel,storm):
	if not regions:regions=JSON.parse_string(FileAccess.get_file_as_string("res://assets/regions.json"))
	if region!=last_region:
		sky.texture=svg("sea"+str(region),regions.waters[region]) if region else preload("res://assets/sky.svg")
		last_region=region
	if vessel!=last_ship:
		ship.texture=svg("sail"+str(vessel),regions.sails[vessel]) if vessel else preload("res://assets/ship.svg")
		last_ship=vessel
	sky.modulate=Color("8597c4") if storm else Color.WHITE

func key_icon(key):
	if key=="coin":
		return svg(key,'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 24 24"><defs><linearGradient id="gold" x1="0" x2=".8" y2="1"><stop stop-color="#ffffbd"/><stop offset=".52" stop-color="#ffc85c"/><stop offset="1" stop-color="#bc6d2a"/></linearGradient></defs><circle cx="12" cy="12" r="11" fill="url(#gold)" stroke="#ffd788"/><circle cx="12" cy="12" r="8.5" fill="none" stroke="#ae5f21" stroke-width="1.2"/><path fill="#985321" d="M12 4L14 10L19 12L14 14L12 20L10 14L5 12L10 10Z"/><path fill="#fffbb8" d="M12 6L14 10L12 12Z"/></svg>')
	var d=engravings.paths.get(key,"")
	if key=="refresh":d="M21 9a9 9 0 0 0-15-4L3 8m0-5v5h5m-5 7a9 9 0 0 0 15 4l3-3m0 5v-5h-5"
	return svg("key-"+key,'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 24 24"><path fill="none" stroke="#fff" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" d="'+d+'"/></svg>')
