extends BaseButton

# Keep the hit region fixed. Only the face and its inscription travel.
var table
var role = "plain"
var caption = ""
var glyph = ""
var amount = ""
var current_tab = false
var highlight = false
var art
var font_size = 21
var face_width = 0
var face_height = 47
var travel = 0.
var movement: Tween

func _ready():
	mouse_default_cursor_shape = CURSOR_ARROW if disabled else CURSOR_POINTING_HAND
	mouse_filter = MOUSE_FILTER_PASS
	action_mode = BaseButton.ACTION_MODE_BUTTON_RELEASE
	button_down.connect(change.bind(1.))
	button_up.connect(change.bind(0.))
	mouse_exited.connect(change.bind(0.))
	mouse_entered.connect(refresh)
	focus_entered.connect(queue_redraw)
	focus_exited.connect(queue_redraw)

func refresh():
	change(1. if get_draw_mode() in [DRAW_PRESSED, DRAW_HOVER_PRESSED] else 0.)

func change(to):
	if movement and movement.is_valid(): movement.kill()
	if table.prefs.calm or disabled:
		shift(to)
	else:
		movement=create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		movement.tween_method(shift,travel,to,.052 if to>0 else .115)

func shift(v):
	travel=v
	queue_redraw()

func _notification(what):
	if what == NOTIFICATION_SCROLL_BEGIN and is_node_ready():change(0.)

static func plate(table,w:int,h:int,kind,base):
	var id="key-%s-%s-%d-%d"%[kind,base,w,h]
	if id in table.tex:return table.tex[id]
	var gold=kind=="sail"
	var price=kind=="buy" or kind=="upgrade"
	var c=["ffeaac","edbe70","d69746","f4c172","ffecb4","875019","633d22"] if gold else (
		["385662","213f4d","17313f","21424d","cfaf78","765c40","08141b"] if price else
		["345363","203c50","162f40","213d4c","7d9b9f","375462","071623"])
	if kind=="upgrade":c=["2e605d","1d4849","143637","234f4b","89c4af","416e67","071b1a"]
	if kind=="danger":c=["5e2d34","441e25","32141a","492128","e5968b","7c3939","1c0a0d"]
	if kind=="disabled":c=["1d3442","192e3a","152936","172d39","475d67","273e4b","0e202b"]
	var r=8 if gold else 6
	var xml='<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">'%[w*3,h*3,w,h]
	xml+='<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#%s"/><stop offset=".29" stop-color="#%s"/><stop offset=".86" stop-color="#%s"/><stop offset="1" stop-color="#%s"/></linearGradient>'%c.slice(0,4)
	xml+='<linearGradient id="b" x2=".94" y2=".29"><stop stop-color="#%s"/><stop offset=".25" stop-color="#%s"/><stop offset=".52" stop-color="#%s"/><stop offset=".82" stop-color="#%s"/><stop offset="1" stop-color="#%s"/></linearGradient></defs>'%[c[4],c[5],c[4],c[5],c[4]]
	var outer='M%d 1 H%d L%d %d V%d L%d %d H%d L1 %d V%dZ'%[r,w-r,w-1,r,h-r,w-r,h-1,r,h-r,r]
	var inner='M%d 4 H%d L%d %d V%d L%d %d H%d L4 %d V%dZ'%[r+2,w-r-2,w-4,r+2,h-r-2,w-r-2,h-4,r+2,h-r-2,r+2]
	if base:
		xml+='<path d="%s" fill="#%s" stroke="#040e15" stroke-width="1.6"/>'%[outer,c[5] if gold else c[6]]
		xml+='<path d="M2 %dL%d %dH%dL%d %d" stroke="#%s" fill="none" stroke-opacity=".65"/>'%[h-r,r,h-2,w-r,w-2,h-r,c[2]]
	else:
		xml+='<path d="%s" fill="url(#a)" stroke="url(#b)" stroke-width="1.5"/>'%outer
		xml+='<path d="M2 %dL%d 1.7H%dL%d %d" stroke="#fff4c2" fill="none" opacity="%s"/>'%[r,r,w-r,w-2,r,".95" if gold else ".36"]
		if gold:
			xml+='<path d="%s" stroke="#825024" stroke-width=".85" opacity=".82" fill="none"/>'%inner
			xml+='<path d="M10 %dH%d" stroke="#ffeb9a" stroke-width=".85"/>'%[h-5,w-10]
			for x in [15,w-15]:
				xml+='<path d="M%d %dl3.1 5-3.1 5-3.1-5Z" fill="#815022"/>'%[x,h*.5-5]
				xml+='<path d="M%d %dl2 3.5-2-1Z" fill="#ffdd8b"/>'%[x,h*.5-3]
			for j in 90:
				xml+='<path d="M%d %dh%d" stroke="%s" opacity=".11" stroke-width=".5"/>'%[8+(j*73)%(w-33),6+(j*19)%(h-12),3+(j*13)%21,"#73451d" if j%2 else "#fff9be"]
		else:
			xml+='<path d="M%d %dH%d" stroke="#081c29" opacity=".62"/>'%[r+1,h-3,w-r-1]
	return table.svg(id,xml+"</svg>")

static func round_plate(table,radius:int,base:bool,kind="plain"):
	var id="key-round-%s-%s-%d"%[kind,base,radius]
	if id in table.tex:return table.tex[id]
	var size_i=(radius+3)*2
	var c=size_i*0.5
	var pal=["345363","203c50","162f40","213d4c","8fb0b4","375462","071623"]
	if kind=="close":pal=["39505e","223949","172936","243a49","a7b8b6","3c5360","081620"]
	var xml='<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">'%[size_i*3,size_i*3,size_i,size_i]
	xml+='<defs><linearGradient id="ra" x2="0" y2="1"><stop stop-color="#%s"/><stop offset=".30" stop-color="#%s"/><stop offset=".85" stop-color="#%s"/><stop offset="1" stop-color="#%s"/></linearGradient>'%pal.slice(0,4)
	xml+='<linearGradient id="rb" x2=".94" y2=".29"><stop stop-color="#%s"/><stop offset=".28" stop-color="#%s"/><stop offset=".55" stop-color="#%s"/><stop offset=".82" stop-color="#%s"/><stop offset="1" stop-color="#%s"/></linearGradient></defs>'%[pal[4],pal[5],pal[4],pal[5],pal[4]]
	if base:
		xml+='<circle cx="%.1f" cy="%.1f" r="%.1f" fill="#%s" stroke="#040e15" stroke-width="1.6"/>'%[c,c,float(radius)-0.6,pal[6]]
		xml+='<path d="M%.1f %.1f A%.1f %.1f 0 0 0 %.1f %.1f" stroke="#%s" fill="none" stroke-opacity=".55" stroke-width="1.0"/>'%[c-radius*0.72,c+radius*0.55,radius-1.6,radius-1.6,c+radius*0.72,c+radius*0.55,pal[2]]
	else:
		xml+='<circle cx="%.1f" cy="%.1f" r="%.1f" fill="url(#ra)" stroke="url(#rb)" stroke-width="1.5"/>'%[c,c,float(radius)-0.8]
		xml+='<path d="M%.1f %.1f A%.1f %.1f 0 0 1 %.1f %.1f" stroke="#fff4c2" fill="none" opacity=".42" stroke-width="1.1"/>'%[c-radius*0.72,c-radius*0.42,radius-2.2,radius-2.2,c+radius*0.72,c-radius*0.42]
		xml+='<circle cx="%.1f" cy="%.1f" r="%.1f" fill="none" stroke="#081c29" stroke-opacity=".48" stroke-width="0.9"/>'%[c,c,float(radius)-3.2]
	return table.svg(id,xml+"</svg>")

static func surface(canvas,table,rect,kind,travel,over=false):
	var base=rect
	var depth=4 if kind=="sail" else (0 if kind=="disabled" else 3)
	base.position.y+=depth
	canvas.draw_texture_rect(plate(table,rect.size.x,rect.size.y,kind,true),base,false)
	rect.position.y+=round(depth*travel)
	var tint=Color(1.09,1.09,1.08) if over else Color.WHITE
	canvas.draw_texture_rect(plate(table,rect.size.x,rect.size.y,kind,false),rect,false,tint.lerp(Color(.85,.83,.82),travel))
	return rect.get_center()

func _draw():
	if not table:return
	var hover=is_hovered() and not disabled
	var lift=travel if not table.prefs.calm else 0.
	if role=="helm" or role=="close":
		var rad=23 if role=="helm" else 21
		var pad=rad+3
		var c=size*.5
		var depth=3 if not disabled else 0
		var base_rect=Rect2(c.x-pad,c.y-pad+depth-1,pad*2,pad*2)
		var face_rect=Rect2(c.x-pad,c.y-pad+round(depth*lift)-1,pad*2,pad*2)
		draw_texture_rect(round_plate(table,rad,true,role),base_rect,false)
		var rtint=Color(1.12,1.12,1.10) if hover else Color.WHITE
		if disabled:rtint=Color(.68,.72,.75)
		draw_texture_rect(round_plate(table,rad,false,role),face_rect,false,rtint.lerp(Color(.85,.83,.82),lift))
		if hover:
			draw_arc(face_rect.get_center(),float(rad)-0.5,0.,TAU,36,Color("f4cb83cc"),1.2,true)
	var gold=role=="sail"
	var danger=role=="danger"
	var price=amount!=""
	var width=face_width if face_width else size.x
	var center=size*.5
	var active=role=="tab" and current_tab
	var ink=Color("291d14") if gold else (Color("ffda91") if active else (Color("ffd8ce") if danger else Color("f5ebd4")))
	if disabled:ink=Color("8fa5ae")
	var rect=Rect2((size.x-width)*.5,round((size.y-face_height)*.5)-2,width,face_height)
	if role in ["plain","sail","buy","upgrade","danger"]:
		center=surface(self,table,rect,"disabled" if disabled else role,lift,hover)
		if highlight and not disabled:
			var halo=StyleBoxFlat.new()
			halo.bg_color=Color.TRANSPARENT
			halo.border_color=Color("ffe394")
			halo.set_border_width_all(2)
			halo.set_corner_radius_all(9)
			draw_style_box(halo,rect.grow(3))
		if table.prefs.calm and travel>0: ink=ink.lerp(Color("8e9fa2"),.44)
	elif role in ["helm","close"]:
		ink=Color("ffdb98") if hover else (Color("8fa5ae") if disabled else Color("f2e8d2"))
		center.y+=round(3*lift)-1
	else:
		ink=Color("ffdb98") if hover or active else Color("bed1d6")
		if role=="link":ink=Color("e9d9b9") if not disabled else Color("8298a3")
		if active:
			var y=size.y-2
			draw_line(Vector2(center.x-51,y),Vector2(center.x+51,y),Color("deaf69"),2,true)
			for side in [-1,1]:
				var p=Vector2(center.x+side*51,y)
				draw_colored_polygon(PackedVector2Array([p+Vector2(0,-4),p+Vector2(4,0),p+Vector2(0,2),p+Vector2(-4,0)]),Color("ffd995"))
		center.y+=2*lift
		if travel>0:ink=ink.lerp(Color("dcba80"),travel)
	if has_focus() and table.keyboard_focus:
		draw_rect(Rect2(Vector2.ZERO,size).grow(-3),Color("f8d48c"),false,1.5)
	if role=="lock":
		var locked=glyph=="lock"
		ink=table.GOLD if locked else table.LIGHT
		if hover:ink=ink.lightened(.24)
		ink=ink.lerp(table.HAIR,travel*.6)
		draw_texture_rect(table.key_icon(glyph),Rect2(center.x-12,center.y-24,24,24),false,ink)
		var label_width=table.small.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x
		inscribe(table.small,caption,16,center.x-label_width*.5,center.y+14,label_width,ink,false)
		return
	var font=table.big if role!="link" else table.small
	var sz=font_size
	var icon=art if art else (table.key_icon(glyph) if glyph else null)
	var side=20 if price else (27 if role in ["tab","sail","helm"] else (20 if role=="close" else 24))
	var gap=6 if price else 10
	var money=table.NUM.get_string_size(amount,HORIZONTAL_ALIGNMENT_LEFT,-1,22).x if price else 0
	var extra=(side+gap if icon and caption else (side if icon else 0)) + (money+10 if price else 0)
	var limit=width-(54 if gold else 34) if role not in ["helm","close"] else width
	var span=font.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x
	while span+extra>limit and sz>15:
		sz-=1
		span=font.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x
	var x=round(center.x-(span+extra)*.5)
	if icon:
		var icon_col=Color.WHITE if art or glyph=="coin" else ink
		if disabled:icon_col=ink
		draw_texture_rect(icon,Rect2(x,round(center.y-side*.5),side,side),false,icon_col)
		x+=side+gap
	if price:
		inscribe(table.NUM,amount,22,x,center.y,money,Color("ffdb91") if not disabled else ink,false)
		x+=money+10
	if caption:inscribe(font,caption,sz,x,center.y,span,ink,gold)

func inscribe(font,s,sz,x,y,w,tint,light):
	var baseline=Vector2(x,round(y+table.baseline_offset(font,sz)))
	draw_string(font,baseline+Vector2.DOWN,s,HORIZONTAL_ALIGNMENT_LEFT,-1,sz,Color("ffedb178") if light else Color("030f1977"))
	draw_string(font,baseline,s,HORIZONTAL_ALIGNMENT_LEFT,-1,sz,tint)
