extends BaseButton

var table
var card: Dictionary
var chosen=false
const FACES=["fcf2d7","d5e4ed","ffe4a3","e1f8ed","e9faff","b4eae8","ffcab0"]
const ACCENTS=["c8ae84","527285","be883f","68aabb","85d1f4","248c93","c14143"]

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
	var r=Rect2(3,4 if not active else 7,size.x-6,size.y-12)
	fill(Rect2(r.position+Vector2(0,4),r.size),Color("07131f"))
	fill(r,Color(FACES[f]),9,table.GOLD if chosen else Color("f2e7cd"),3 if chosen else 1)
	fill(r.grow(-4),Color.TRANSPARENT,6,accent,1)
	if has_focus():fill(r.grow(2),Color.TRANSPARENT,9,table.BLUE,2)
	var y=r.position.y
	draw_string(table.NUM,Vector2(12,y+27),table.rank_of(card.r),HORIZONTAL_ALIGNMENT_LEFT,-1,25,ink)
	var pip=table.suit_texture(suit)
	draw_texture_rect(pip,Rect2(Vector2(size.x-30,y+13),Vector2(15,15)),false,ink)
	draw_texture_rect(pip,Rect2(Vector2((size.x-33)*.5,y+34),Vector2(33,33)),false,ink)
	if chosen:
		draw_circle(Vector2(size.x-14,y+12),8,table.GOLD)
		draw_polyline(PackedVector2Array([Vector2(size.x-18,y+12),Vector2(size.x-15,y+15),Vector2(size.x-10,y+9)]),table.INK,2.,true)
	var tags: Array[String]=[]
	if f:tags.append(table.meta.foils[f][0])
	var temper=int(card.get("temper",0))
	var mark=int(card.get("mark",0))
	if temper:tags.append(table.meta.tempers[temper][0])
	if mark:tags.append(table.meta.marks[mark][0])
	if not tags.is_empty():
		if tags.size()==3:
			center_text(tags[0],y+83,table.small,14,ink)
			center_text(tags[1]+" "+tags[2],y+100,table.small,14,ink)
		else:
			for i in tags.size():center_text(tags[i],y+83+17*i,table.small,14,ink)
