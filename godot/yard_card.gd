extends BaseButton

var table
var card: Dictionary
var chosen=false
var badge_text=""
var badge_color=Color("7af4de")
var dimmed=false
const FACES=["fbf9f3","d5e4ed","ffe4a3","e1f8ed","e9faff","b4eae8","ffcab0"]
const ACCENTS=["c8ae8450","52728588","be883f88","68aabb88","85d1f488","248c9388","c1414388"]
const TAG_BG=[Color("3c321e"),Color("1a4a42"),Color("3e264a")]
const TAG_FG=[Color("fff0c4"),Color("c6fff0"),Color("f2dcff")]

func _ready():
	mouse_filter=MOUSE_FILTER_PASS
	action_mode=BaseButton.ACTION_MODE_BUTTON_RELEASE
	mouse_entered.connect(queue_redraw)
	mouse_exited.connect(queue_redraw)
	focus_entered.connect(queue_redraw)
	focus_exited.connect(queue_redraw)
	button_down.connect(queue_redraw)
	button_up.connect(queue_redraw)

func _notification(what):
	if what==NOTIFICATION_SCROLL_BEGIN: queue_redraw()

func fill(r,base,corner=8.,border=Color.TRANSPARENT,width=0):
	var st=StyleBoxFlat.new()
	st.bg_color=base
	st.set_corner_radius_all(int(corner))
	st.border_color=border
	st.set_border_width_all(width)
	draw_style_box(st,r)

func center_text(text,y,font,amount,ink):
	var width=font.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,amount).x
	draw_string(font,Vector2((size.x-width)*.5,y),text,HORIZONTAL_ALIGNMENT_LEFT,-1,amount,ink)

func _draw():
	if not table or card.is_empty():return
	var f=int(card.get("foil",0))
	var suit=int(card.s)
	var ink=table.RED if suit in [1,3] else table.DARK
	var accent=Color(ACCENTS[f])
	var active=not disabled and get_draw_mode() in [DRAW_PRESSED,DRAW_HOVER_PRESSED]
	var hover=not disabled and is_hovered()
	var r=Rect2(3,4 if not active else 7,size.x-6,size.y-12)
	fill(Rect2(r.position+Vector2(0,2),r.size),Color("020c1652"),7.)
	fill(r,Color(FACES[f]).lightened(.04 if hover else 0.),7,table.GOLD if chosen else (Color("b8e8ee") if hover else Color("dcd6c8")),2 if chosen or hover else 1)
	fill(r.grow(-4),Color.TRANSPARENT,5,accent,1)
	if has_focus() and table.keyboard_focus:fill(r.grow(2),Color.TRANSPARENT,9,table.BLUE,2)
	var y=r.position.y
	draw_string(table.NUM,Vector2(12,y+27),table.rank_of(card.r),HORIZONTAL_ALIGNMENT_LEFT,-1,24,ink)
	var pip=table.suit_texture(suit)
	draw_texture_rect(pip,Rect2(Vector2(size.x-29,y+13),Vector2(14,14)),false,ink)
	draw_texture_rect(pip,Rect2(Vector2((size.x-31)*.5,y+33),Vector2(31,31)),false,ink)
	if chosen:
		draw_circle(Vector2(size.x-14,y+12),9,table.GOLD)
		draw_polyline(PackedVector2Array([Vector2(size.x-18,y+12),Vector2(size.x-15,y+15),Vector2(size.x-10,y+9)]),table.INK,2.,true)
	var tags: Array=[]
	if f:tags.append([table.meta.foils[f][0],0])
	var temper=int(card.get("temper",0))
	var mark=int(card.get("mark",0))
	if temper:tags.append([table.meta.tempers[temper][0],1])
	if mark:tags.append([table.meta.marks[mark][0],2])
	if badge_text!="":
		var bw=minf(r.size.x-8.,table.small.get_string_size(badge_text,HORIZONTAL_ALIGNMENT_LEFT,-1,12).x+12.)
		var br=Rect2((size.x-bw)*.5,r.end.y-21.,bw,17.)
		fill(br,Color("0a1e2de8"),5,badge_color,1)
		var tw=table.small.get_string_size(badge_text,HORIZONTAL_ALIGNMENT_LEFT,-1,12).x
		draw_string(table.small,Vector2((size.x-tw)*.5,br.position.y+13.),badge_text,HORIZONTAL_ALIGNMENT_LEFT,-1,12,badge_color)
	elif not tags.is_empty():
		var count=tags.size()
		for i in count:
			var label_s=tags[i][0]
			var kind=tags[i][1]
			var row_y=r.end.y-19.-float(count-1-i)*16.
			if count==3 and i==1:
				var pair_s=tags[1][0]+" "+tags[2][0]
				var pw=minf(r.size.x-6.,table.small.get_string_size(pair_s,HORIZONTAL_ALIGNMENT_LEFT,-1,11).x+8.)
				fill(Rect2((size.x-pw)*.5,r.end.y-19.,pw,15.),TAG_BG[kind],4)
				center_text(pair_s,r.end.y-7.,table.small,11,TAG_FG[kind])
				continue
			elif count==3 and i==2:
				continue
			var y_pos=(r.end.y-36.) if count==3 and i==0 else row_y
			var tw=table.small.get_string_size(label_s,HORIZONTAL_ALIGNMENT_LEFT,-1,12).x
			var pw=minf(r.size.x-8.,tw+10.)
			fill(Rect2((size.x-pw)*.5,y_pos,pw,15.),TAG_BG[kind],4)
			center_text(label_s,y_pos+12.,table.small,12,TAG_FG[kind])
	if dimmed:
		fill(r,Color("08192888"),9)
