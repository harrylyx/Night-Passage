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
	record_bg(node, bounds.position)
	node.material = ShaderMaterial.new()
	node.material.shader = TIDE
	node.material.set_shader_parameter("distant",distant)
	return node.material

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
	picture(bg,Rect2(-24,-24,588,1008))
	sky = record_bg(picture(preload("res://assets/sky.svg"),frame),frame.position)
	ship = picture(preload("res://assets/ship.svg"),frame)
	ship.pivot_offset = Vector2(380,164)
	ocean = water(Rect2(16,181,508,106),true)
	shade = record_bg(picture(preload("res://assets/shade.svg"),frame),frame.position)
	surf = water(Rect2(16,428,508,122),false)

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
