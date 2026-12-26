extends Control

var table
var title
var sub
const HARBOR_SCROLL = ["store","services","crate","inspect_stock","builds","yard","alter","repair","yard_confirm","exchange","exchange_confirm","event","routes","tools","gear","dev_deck","dev_card","dev_add","dev_swap"]
var harbor_tab="store"
const YardCard=preload("res://yard_card.gd")
const YARD_NAMES={"remove":"移除","copy":"复刻","rank":"改变点数","dye":"改变花色","enchant":"单牌加成","temper":"强化","mark":"印记"}
var yard_offset=0
var yard_selected=-1
var yard_session=""
var alter_offset=0
var alter_card_id=-1
var dev_deck_offset=0
var crate_key=""
var crate_revealed=0
var shelf_offset=0
var fresh_relics=[]
var last_stock_relics=[]
var pending_toast=""
var pending_toast_tone=Color("8ee8cf")
var web_cancel_callback
var list
var footer
var current = ""
var arg
var scrim: ColorRect
var container
var scroll
var scroll_hint: Control
var g
var m
var state
var seed
var launch_ship = 0
var launch_mode = 0
var note_token = 0
var back_key = ""
var back_arg
var hint = ""
var replay_timer: Timer
var replay_context = {}
var replay_label: Label
var replay_button
var replay_index = 0
var replay_progress: ProgressBar
var replay_pin_box: VBoxContainer
var replay_list_box: VBoxContainer
var replay_expanded = {}
var replay_step_nodes = {}
var lab_query = ""
var lab_results: VBoxContainer
var lab_slots_label: Label
var atlas_query = ""
var atlas_quality = -1
var atlas_seen = 0
var atlas_kind = ""
var atlas_results: VBoxContainer
var atlas_count_label: Label

func _ready():
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	hide()
	web_cancel_callback=table.platform.bind_touch_cancel(_web_touch_canceled)

func _web_touch_canceled(_args):
	cancel_port_press()

func _input(event):
	if event is InputEventMouseButton and event.is_canceled():cancel_port_press()
	if (event is InputEventMouseButton or event is InputEventScreenTouch) and event.pressed:
		if table and table.keyboard_focus:
			table.keyboard_focus=false
			var owner=get_viewport().gui_get_focus_owner()
			if owner:owner.queue_redraw()
	elif event is InputEventKey and event.pressed and event.keycode in [KEY_TAB,KEY_UP,KEY_DOWN,KEY_LEFT,KEY_RIGHT]:
		if table and not table.keyboard_focus:
			table.keyboard_focus=true
			var owner=get_viewport().gui_get_focus_owner()
			if owner:owner.queue_redraw()

func cancel_port_press():
	if visible and is_instance_valid(container):
		container.propagate_notification(NOTIFICATION_SCROLL_BEGIN)

func close():
	if is_instance_valid(replay_timer):
		replay_timer.stop()
		replay_timer.queue_free()
		replay_timer=null
	replay_context={}
	replay_pin_box=null
	replay_list_box=null
	replay_progress=null
	replay_step_nodes={}
	scroll_hint=null
	hide()
	if container:
		container.queue_free()
		container=null
	scrim=null
	for child in get_children():child.queue_free()
	table.menu_open=false
	table.last_input=table.time
	current=""

func back():
	if back_key=="":close()
	else:open(back_key,back_arg)

func notice(msg,tone=Color("ffb08d")):
	note_token+=1
	var ticket=note_token
	sub.text=msg
	sub.add_theme_color_override("font_color",tone)
	await get_tree().create_timer(3.0).timeout
	if ticket==note_token and visible and is_instance_valid(sub):
		sub.text=hint
		sub.add_theme_color_override("font_color",table.LIGHT)

func style(fill,edge,pad=12):
	var bg=StyleBoxFlat.new()
	bg.bg_color=fill
	bg.border_color=edge
	bg.set_border_width_all(1)
	bg.set_corner_radius_all(8)
	bg.set_content_margin_all(pad)
	return bg

func txt(s,sz=17,col=Color("b7d2d9"),where=null):
	var l=Label.new()
	l.add_theme_font_override("font",table.small if sz<20 else table.big)
	l.add_theme_font_size_override("font_size",sz)
	l.add_theme_color_override("font_color",col)
	l.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	l.text=s
	l.mouse_filter=MOUSE_FILTER_IGNORE
	var target=where if where else list
	target.add_child(l)
	return l

func row(s,cb=Callable(),special=false,where=null):
	if where and where==footer:
		var key=harbor_action(s,cb,footer,"sail" if special else "plain")
		key.face_height=48
		key.font_size=20
		if current in ["settings","confirm","fleet"] and not state.practice:
			key.face_width=192
		return key
	var b=Button.new()
	var edge=Color("d2a85f") if special else Color("2b4f64")
	var bg=Color("292318") if special else Color("0f293b")
	b.add_theme_stylebox_override("normal",style(bg,edge,13))
	b.add_theme_stylebox_override("hover",style(bg.lightened(.09),Color("e6be78") if special else Color("5c8da6"),13))
	b.add_theme_stylebox_override("pressed",style(bg.darkened(.16),Color("7af4de"),13))
	b.add_theme_stylebox_override("disabled",style(Color("0a1d2b"),Color("1a3648"),13))
	b.add_theme_stylebox_override("focus",StyleBoxEmpty.new())
	b.add_theme_color_override("font_color",table.GOLD if special else table.CREAM)
	b.add_theme_color_override("font_hover_color",IVORY)
	b.add_theme_color_override("font_disabled_color",Color("7a95a0"))
	b.add_theme_font_override("font",table.big if special else table.small)
	b.add_theme_font_size_override("font_size",18 if special else 17)
	b.custom_minimum_size.y=50
	b.mouse_filter=MOUSE_FILTER_PASS
	b.action_mode=BaseButton.ACTION_MODE_BUTTON_RELEASE
	b.mouse_default_cursor_shape=CURSOR_POINTING_HAND if cb.is_valid() else CURSOR_ARROW
	b.size_flags_horizontal=SIZE_EXPAND_FILL
	b.alignment=HORIZONTAL_ALIGNMENT_CENTER if special or where else HORIZONTAL_ALIGNMENT_LEFT
	b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	b.text=s
	var parent=where if where else list
	parent.add_child(b)
	if cb.is_valid():b.pressed.connect(cb)
	else:b.disabled=true
	return b

func section_head(name,detail=""):
	var band=harbor_line(list,10)
	band.custom_minimum_size.y=36
	fixed_label(band,name,17,BRASS)
	var line=strip(band,1,Color("2b4d60"))
	line.size_flags_horizontal=SIZE_EXPAND_FILL
	line.size_flags_vertical=SIZE_SHRINK_CENTER
	if detail:fixed_label(band,detail,15,PALE)
	return band

func card_button(cb=Callable(),accent=false,min_h=64,pad=12):
	var b=Button.new()
	var bg=Color("1c2824") if accent else Color("0f2839")
	var edge=Color("c9a25c") if accent else Color("28485c")
	b.custom_minimum_size.y=min_h
	b.size_flags_horizontal=SIZE_EXPAND_FILL
	b.mouse_filter=MOUSE_FILTER_PASS
	b.action_mode=BaseButton.ACTION_MODE_BUTTON_RELEASE
	b.mouse_default_cursor_shape=CURSOR_POINTING_HAND if cb.is_valid() else CURSOR_ARROW
	b.add_theme_stylebox_override("normal",style(bg,edge,pad))
	b.add_theme_stylebox_override("hover",style(bg.lightened(.10),Color("e5be76") if accent else Color("649eb3"),pad))
	b.add_theme_stylebox_override("pressed",style(bg.darkened(.16),Color("7af4de"),pad))
	b.add_theme_stylebox_override("disabled",style(Color("0b1e2c"),Color("1a3647"),pad))
	b.add_theme_stylebox_override("focus",StyleBoxEmpty.new())
	if cb.is_valid():b.pressed.connect(cb)
	else:b.disabled=true
	return b

func toggle_row(icon_key,label_text,desc_text,checked:bool,cb:Callable):
	var b=card_button(cb,false,66,0)
	b.accessibility_name=label_text+"，"+("开" if checked else "关")
	list.add_child(b)
	var line=harbor_line(b,12)
	line.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	line.offset_left=14
	line.offset_right=-14
	harbor_icon(icon_key,line,26,table.MINT if checked else PALE)
	var info=harbor_stack(line,2)
	info.size_flags_vertical=SIZE_SHRINK_CENTER
	fixed_label(info,label_text,19,IVORY)
	if desc_text:
		var td=fixed_label(info,desc_text,15,Color("b6cfd6"))
		td.size_flags_horizontal=SIZE_EXPAND_FILL
		td.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	var pill_wrap=CenterContainer.new()
	pill_wrap.mouse_filter=MOUSE_FILTER_IGNORE
	pill_wrap.custom_minimum_size=Vector2(62,32)
	line.add_child(pill_wrap)
	var pill=Panel.new()
	pill.mouse_filter=MOUSE_FILTER_IGNORE
	pill.custom_minimum_size=Vector2(56,30)
	var pst=StyleBoxFlat.new()
	pst.bg_color=Color("1e6e6a") if checked else Color("163144")
	pst.border_color=Color("7af4de") if checked else Color("48697c")
	pst.set_border_width_all(1)
	pst.set_corner_radius_all(15)
	pill.add_theme_stylebox_override("panel",pst)
	pill_wrap.add_child(pill)
	var knob=Panel.new()
	knob.mouse_filter=MOUSE_FILTER_IGNORE
	knob.size=Vector2(22,22)
	knob.position=Vector2(30 if checked else 4,4)
	var kst=StyleBoxFlat.new()
	kst.bg_color=Color("ecfffb") if checked else Color("8aa6b2")
	kst.set_corner_radius_all(11)
	knob.add_theme_stylebox_override("panel",kst)
	pill.add_child(knob)
	return b

func nav_row(icon_key,title_text,desc_text,cb:Callable,badge="",accent=false):
	var wrap=MarginContainer.new()
	wrap.size_flags_horizontal=SIZE_EXPAND_FILL
	wrap.mouse_filter=MOUSE_FILTER_PASS
	list.add_child(wrap)
	var b=card_button(cb,accent,64,0)
	b.size_flags_vertical=SIZE_EXPAND_FILL
	b.accessibility_name=title_text+(("，"+desc_text) if desc_text else "")+(("，"+badge) if badge else "")
	wrap.add_child(b)
	var pad=margin(wrap,14,14,10,10)
	var line=harbor_line(pad,12)
	harbor_icon(icon_key,line,25,BRASS if accent else Color("9cd4d6"))
	var info=harbor_stack(line,3)
	info.size_flags_vertical=SIZE_SHRINK_CENTER
	fixed_label(info,title_text,19,BRASS if accent else IVORY)
	if desc_text:
		txt(desc_text,15,Color("c4dae0"),info)
	if badge:
		var bl=fixed_label(line,badge,15,table.MINT if not accent else BRASS)
		bl.size_flags_horizontal=SIZE_SHRINK_END
	if cb.is_valid():harbor_icon("arrow",line,18,BRASS if accent else Color("6f93a3"))
	return b

func go(s,k,val=null,special=false):
	return row(s,open.bind(k,val),special)

func act(s,op,args=[],dest="",special=false):
	return row(s,table.command.bind(op,args,dest),special)

func heading(s):
	txt(s,20,table.GOLD)

func frame(name,desc=""):
	title.text=name
	hint=desc if desc else state.port+"   ·   "+m.ships[int(g.ship)][0]+"   ·   %d 金币"%g.coins
	sub.text=hint

func apply_bleed(node: Control):
	if not is_instance_valid(node):return
	var b=table.stage_bleed
	node.anchor_left=0.0
	node.anchor_top=0.0
	node.anchor_right=1.0
	node.anchor_bottom=1.0
	node.offset_left=-float(b.left)
	node.offset_top=-float(b.top)
	node.offset_right=float(b.right)
	node.offset_bottom=float(b.bottom)

func relayout():
	if is_instance_valid(scrim):
		apply_bleed(scrim)
	if not is_instance_valid(container):
		return
	var sh=float(table.stage_height)
	var embedded=bool(table.platform.embedded_stage())
	if current in ["store","services","routes"] or (current=="tools" and g!=null and g.status=="store"):
		container.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
		return
	if current=="end":
		if embedded or sh!=960.0:
			var w=508.0 if embedded else 500.0
			var ph=minf(685.0,sh-28.0)
			container.size=Vector2(w,ph)
			container.position=Vector2((540.0-w)*0.5,round((sh-ph)*0.5))
		else:
			container.size=Vector2(500.0,685.0)
			container.position=Vector2(20.0,128.0)
		return
	if current=="inspect_stock":
		var gear_sale=arg is Dictionary and arg.has("buy") and arg.relic
		var dev_gear=table.rules.dev() and not state.practice and arg is Dictionary and arg.get("relic",false)
		var ph=518.0 if (gear_sale and dev_gear) else (502.0 if (gear_sale or dev_gear) else 444.0)
		ph=minf(ph,sh-32.0)
		container.size=Vector2(446.0,ph)
		container.position=Vector2(47.0,round((sh-ph)*0.5))
		return
	if embedded:
		container.position=Vector2(16.0,14.0)
		container.size=Vector2(508.0,maxf(420.0,sh-28.0))
	elif sh!=960.0:
		var pad=clampf((sh-800.0)*0.25+16.0,14.0,56.0)
		container.position=Vector2(20.0,pad)
		container.size=Vector2(500.0,maxf(420.0,sh-pad*2.0))
	else:
		container.position=Vector2(20.0,56.0)
		container.size=Vector2(500.0,848.0)

func open(key,value=null):
	if key in ["lab","demos","dev_home","dev_deck","dev_card","dev_add","dev_swap"] and not table.rules.dev():return
	var prev=current
	if key=="supplies":key="store"
	if key in ["store","services","tools"]:harbor_tab=key
	if prev=="yard" and is_instance_valid(scroll):yard_offset=scroll.scroll_vertical
	if prev=="alter" and is_instance_valid(scroll):
		alter_offset=scroll.scroll_vertical
		alter_card_id=int(arg) if arg!=null else -1
	if prev=="dev_deck" and is_instance_valid(scroll):dev_deck_offset=scroll.scroll_vertical
	if prev=="store" and is_instance_valid(scroll):
		shelf_offset=scroll.scroll_vertical
	var old_offset=scroll.scroll_vertical if current==key and scroll else 0
	close()
	state=table.state
	g=state.g
	m=table.meta
	if key=="yard":
		var session="%s:%d"%[g.seed,g.leg]
		if yard_session!=session:
			yard_session=session
			yard_offset=0
			yard_selected=-1
		old_offset=yard_offset
	if key=="alter" and prev in ["repair","yard_confirm"] and int(value)==alter_card_id:
		old_offset=alter_offset
	if key=="dev_deck" and prev in ["dev_card","dev_add"]:
		old_offset=dev_deck_offset
	if key=="review":
		replay_expanded={}
	current=key
	arg=value
	visible=true
	table.menu_open=true
	note_token+=1
	if key in ["store","services","routes"] or (key=="tools" and g.status=="store"):
		port_page(key)
		if prev in ["inspect_stock","crate","tools","gear","settings","event","routes","exchange","exchange_confirm"] and key=="store" and is_instance_valid(scroll) and key!=prev:
			old_offset=shelf_offset
		if old_offset:scroll.set_deferred("scroll_vertical",old_offset)
		if pending_toast!="":
			var msg=pending_toast
			var tone=pending_toast_tone
			pending_toast=""
			notice(msg,tone)
		return
	var dark=ColorRect.new()
	dark.color=Color("06141f") if g.status=="store" else Color("020d1cb8")
	scrim=dark
	add_child(dark)
	apply_bleed(dark)
	container=PanelContainer.new()
	container.position=Vector2(20,56)
	container.size=Vector2(500,848)
	container.add_theme_stylebox_override("panel",style(Color("091e30"),Color("c49c5d"),18))
	add_child(container)
	var col=VBoxContainer.new()
	col.add_theme_constant_override("separation",9)
	container.add_child(col)
	var top=harbor_line(col,8)
	if key=="inspect_stock":
		var left_pad=Control.new()
		left_pad.custom_minimum_size=Vector2(50,50)
		left_pad.mouse_filter=MOUSE_FILTER_IGNORE
		top.add_child(left_pad)
	title=txt("",26,table.GOLD,top)
	title.size_flags_horizontal=SIZE_EXPAND_FILL
	title.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	title.autowrap_mode=TextServer.AUTOWRAP_OFF
	title.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	if key not in ["end"]:
		var xbtn=harbor_action("",back,top,"close","close")
		xbtn.custom_minimum_size=Vector2(50,50)
		xbtn.size_flags_horizontal=SIZE_SHRINK_END
		xbtn.accessibility_name="关闭"
	sub=txt("",16,table.LIGHT,col)
	if key=="inspect_stock":
		sub.autowrap_mode=TextServer.AUTOWRAP_OFF
		sub.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	if key=="review":
		replay_pin_box=VBoxContainer.new()
		replay_pin_box.add_theme_constant_override("separation",6)
		col.add_child(replay_pin_box)
	scroll=ScrollContainer.new()
	quiet_scroll()
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	scroll.scroll_deadzone=12
	scroll.size_flags_vertical=SIZE_EXPAND_FILL
	col.add_child(scroll)
	list=VBoxContainer.new()
	list.add_theme_constant_override("separation",9)
	list.size_flags_horizontal=SIZE_EXPAND_FILL
	list.mouse_filter=MOUSE_FILTER_PASS
	scroll.add_child(list)
	if key not in ["end","inspect_stock"]:
		var hint_bar=harbor_panel(col,Color("0d2536e8"),Color("395f73"),0,4)
		hint_bar.mouse_filter=MOUSE_FILTER_IGNORE
		var hl=harbor_line(hint_bar,6)
		hl.alignment=BoxContainer.ALIGNMENT_CENTER
		fixed_label(hl,"下方还有更多内容",14,BRASS)
		harbor_icon("arrow",hl,14,BRASS)
		scroll_hint=hint_bar
		scroll_hint.visible=false
		var vbar=scroll.get_v_scroll_bar()
		vbar.changed.connect(update_scroll_hint)
		vbar.value_changed.connect(func(_v):update_scroll_hint())
	footer=HBoxContainer.new()
	footer.add_theme_constant_override("separation",10)
	col.add_child(footer)
	back_key=harbor_tab if g.status=="store" else ("" if g.status=="play" else "end")
	back_arg=null
	match key:
		"end":settle()
		"inspect_stock":inspect_stock()
		"crate":crate_panel(value)
		"settings":settings()
		"tutorial":tutorial()
		"dev_home":
			frame("开发工具","开发者版   ·   与正式版存档独立")
			nav_row("deck","全船具试装","120 件船具自由装卸，0 金币",open.bind("lab"),"试装",true)
			nav_row("knot","自由调牌","任意增减、改点、染色与词条，不限次数",open.bind("dev_deck"),"调牌",true)
			nav_row("star","计分演示","固定牌局体验不同档位动效，不保存",open.bind("demos"),"演示")
		"lab": equipment_lab()
		"dev_deck": dev_deck_page()
		"dev_card": dev_card_page()
		"dev_add": dev_add_page()
		"dev_swap": dev_swap_page()
		"demos": score_demos()
		"fleet","confirm":voyage()
		"hands","journal","deck","map","breakdown","review","tide","scroll","credits":guide()
		"gear","tools","atlas","builds":equipment()
		"yard","alter","repair","yard_confirm","exchange","exchange_confirm","event":harbor()
	harbor_drag_buttons(list)
	if key not in ["end","store","services","inspect_stock","exchange_confirm"]:
		if key in ["crate","yard","alter","repair","yard_confirm","exchange","event","routes","dev_deck","dev_card","dev_add","dev_swap"]:
			var go_back=harbor_action("返回",back,footer)
			go_back.face_width=188
		else:
			row("返回牌桌" if back_key=="" else "返回",back,false,footer)
	if key=="settings" and state.practice:
		row("退出演示",table.start_session.bind(false),true,footer)
	relayout()
	call_deferred("relayout")
	call_deferred("update_scroll_hint")
	if prev=="" and not table.prefs.calm:
		var y=container.position.y
		container.position.y+=16
		container.create_tween().tween_property(container,"position:y",y,.19).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	if old_offset:scroll.set_deferred("scroll_vertical",old_offset)
	if pending_toast!="":
		var msg2=pending_toast
		var tone2=pending_toast_tone
		pending_toast=""
		notice(msg2,tone2)

func update_scroll_hint():
	if not is_instance_valid(scroll_hint) or not is_instance_valid(scroll):return
	var vbar=scroll.get_v_scroll_bar()
	var can_more=vbar.max_value>vbar.page+12.0 and vbar.value+vbar.page<vbar.max_value-12.0
	scroll_hint.visible=can_more

func guide_active() -> bool:
	return g!=null and table.prefs!=null and bool(table.prefs.get("guide",false)) and not state.get("practice",false)

func tutorial():
	frame("玩法指引","夜航牌局新手教程   ·   随时可重新查看")
	var on=bool(table.prefs.get("guide",false))
	toggle_row("light","牌桌与港口实时提示","首航前 3 段高亮推荐牌并显示步骤说明",on,table.command.bind("pref",["guide",not on],"tutorial"))
	var cards=[
		["compass","1. 目标与计分公式","在有限「出牌」次数内打满目标分即可过关。每手得分 = 蓝色点数 × 橙色倍率。每次选 1～5 张牌凑牌型，牌不顺可点「弃牌」换新牌。牌右上角金色勾参与计分，蓝色横线只出牌不计分。"],
		["wave","2. 顺风、潮能与破浪","每张参与计分的顺风花色牌积 1 格潮能。满 3 格时出牌前点「乘风 ×2」可令本手倍率翻倍；点顺风栏还可花 2 格换 1 次弃牌。打出顺子及以上、触发至少 3 件船具或单手获至少 2 格潮能都会蓄 1 层浪，蓄满 3/3 下一手自动「破浪」倍率翻倍。"],
		["anchor","3. 进港购物与船坞改造","货架上的「船具」出牌时从左到右自动触发。点图案先看效果，点价格才扣款，免费「锁定」可留到下港。远洋箱可免费揭晓三件后再决定是否花 6 金币带走一件。航令在牌桌使用。船坞可升级牌型、给单牌叠加加成/强化/印记或移除废牌。「船具管理 › 构筑推荐」可查看搭配。"],
		["light","4. 首航开局建议（种子 LUNA10）","第一步：选三张 5 和两张 K 组成「葫芦」，一手打出 75 × 4 = 300 分直接过关。第二步：进港领 10 金币，先买 1 件易触发的船具，留些金币赚利息（每 5 金币每段生 1 利息）或到船坞升级常用牌型。第三步：离港选航线继续航行，每海域第 3 段会遭遇「风暴」规则。"],
		["helm","5. 实用操作与快捷键","点已装船具可查看详情并左右调整顺序，先加点再乘倍收益更高。键盘 1～0 选牌，空格出牌或跳过动画，D 弃牌，B 乘风，Esc 返回。"],
		["star","6. 词条说明与无尽海","计分牌（金勾）计入点数和词条，非计分牌（蓝线）仅满足出牌张数限制。加成 / 强化 / 印记分占三栏，可同时保留。穿越第 8 海域后进入无尽海：保留全部船具、牌库、牌型等级与金币，目标分逐段提高。"]
	]
	for item in cards:
		var panel=harbor_panel(list,Color("0f2839"),Color("2f5569"),3,12)
		var line=harbor_line(panel,12)
		harbor_icon(item[0],line,30,BRASS)
		var info=harbor_stack(line,4)
		info.size_flags_vertical=SIZE_SHRINK_CENTER
		fixed_label(info,item[1],19,IVORY)
		txt(item[2],16,Color("d1e2e7"),info)
	nav_row("deck","查看全部牌型与等级","查看高牌到同花顺的起步点数与倍率",open.bind("hands"))
	if not state.practice and (g.seed!="LUNA10" or int(g.leg)>0 or int(g.round)>0):
		nav_row("light","重开首航教学局","使用种子 LUNA10 从第 1 段重新练习",open.bind("confirm",["LUNA10",0,0,false]))

func settings():
	frame("航行设置",m.ships[int(g.ship)][0]+"   ·   "+m.modes[int(g.mode)][0]+"   ·   "+g.seed)
	section_head("声音与画面")
	for spec in [
		["sound","游戏音效","出牌、计分与海浪打击声"],
		["water","海面环境声","航行时的背景潮声"],
		["fast","快速计分","跳过计分过程动画直接结算"],
		["calm","减少动态效果","关闭震动、波纹与光效"],
		["guide","实时新手提示","首航前 3 段在牌桌与港口显示步骤指引"]
	]:
		var key=spec[0]
		var v=bool(table.prefs[key])
		var icon="light" if key=="guide" else (key if key in ["sound","fast"] else ("wave" if key=="water" else "moon"))
		toggle_row(icon,spec[1],spec[2],v,table.command.bind("pref",[key,not v],"settings"))
	section_head("本局与记录")
	nav_row("light","玩法指引","规则说明、计分公式与开局建议",open.bind("tutorial"),"查看",true)
	if state.last:nav_row("arrow","复盘上手","查看完整计分步骤与倍率变化",open.bind("review"),state.last.total+" 分")
	nav_row("cup","航海战绩与成就","查看最远航段与成就进度",open.bind("journal"),"%d / %d"%[state.log.badges.size(),state.badges.size()])
	nav_row("deck","船具图鉴","浏览全部船具与品质",open.bind("atlas"),"%d / %d"%[state.log.seen.size(),m.relics.size()])
	section_head("航程")
	if state.practice:
		nav_row("star","返回计分演示菜单","切换其他固定牌局",open.bind("demos"),"",true)
	else:
		nav_row("sail","开启新航程","选择船只、海况与航线种子",open.bind("fleet"))
	nav_row("helm","操作与制作信息","快捷键说明与素材授权",open.bind("credits"))
	if table.rules.dev():
		section_head("开发工具")
		if not state.practice:
			nav_row("deck","全船具试装","不花金币自由装卸",open.bind("lab"),"试装")
			nav_row("knot","自由调牌","任意调整牌库与手牌，0 金币不限次数",open.bind("dev_deck"),"调牌")
		nav_row("star","计分演示","不保存，不计成就",open.bind("demos"),"演示")
	txt("Godot 4.5   ·   Night Passage 4.0",13,Color("6c8a96"))

func voyage():
	if current=="fleet":
		back_key="settings"
		if arg==null:
			launch_ship=int(g.ship)
			launch_mode=int(g.mode)
		else:
			launch_ship=arg[0]
			launch_mode=arg[1]
		frame("开启新航程","已选：%s · %s   ·   最远抵达 %d 段"%[m.ships[launch_ship][0],m.modes[launch_mode][0],state.log.furthest])
		section_head("选择船只","点击切换")
		for i in m.ships.size():
			var s=m.ships[i]
			var locked=s[2]>state.log.furthest
			var badge=("已选" if i==launch_ship else "") if not locked else "%d 段解锁"%s[2]
			nav_row("lock" if locked else "sail",s[0],s[1],Callable() if locked else open.bind("fleet",[i,launch_mode]),badge,i==launch_ship and not locked)
		section_head("选择海况","点击切换")
		for i in [0,3,1,2]:
			nav_row("wave",m.modes[i][0],m.modes[i][2],open.bind("fleet",[launch_ship,i]),"已选" if i==launch_mode else "",i==launch_mode)
		section_head("航线种子与挑战")
		if table.platform.allow_text_input():
			seed=LineEdit.new()
			seed.max_length=12
			seed.text=g.seed
			seed.custom_minimum_size.y=48
			seed.add_theme_font_override("font",table.NUM)
			seed.add_theme_font_size_override("font_size",20)
			seed.add_theme_stylebox_override("normal",style(Color("0b2030"),Color("456a7f"),12))
			seed.add_theme_stylebox_override("focus",style(Color("0f293c"),BRASS,12))
			list.add_child(seed)
			var use_b=harbor_action("使用此种子出航",custom_seed,list,"plain")
			use_b.face_height=46
		else:
			nav_row("star","星海航道","预设种子 STAR77，常规海况",open.bind("confirm",["STAR77",launch_ship,launch_mode,false]))
			nav_row("wave","高潮挑战","预设种子 TIDE42，强风潮汐",open.bind("confirm",["TIDE42",launch_ship,launch_mode,false]))
			nav_row("anchor","礁岩航路","预设种子 REEF88，挑战多变海况",open.bind("confirm",["REEF88",launch_ship,launch_mode,false]))
		nav_row("compass","每日挑战","使用今日种子与探索号出航",open.bind("confirm",["D"+Time.get_date_string_from_system().replace("-",""),0,0,true]))
		nav_row("light","首航教学","种子 LUNA10，练习组成葫芦",open.bind("confirm",["LUNA10",0,0,false]))
		row("随机出航",random_seed,true,footer)
	else:
		var ship_info=m.ships[int(arg[1])]
		var mode_info=m.modes[int(arg[2])]
		frame("确认出航",ship_info[0]+"   ·   "+mode_info[0]+"   ·   "+arg[0])
		back_key="fleet"
		back_arg=[launch_ship,launch_mode]
		var sum_panel=harbor_panel(list,Color("0f2839"),Color("c49c5d"),3,12)
		var sum_stack=harbor_stack(sum_panel,6)
		fixed_label(sum_stack,"船只 · "+ship_info[0],18,BRASS)
		txt(ship_info[1],15,IVORY,sum_stack)
		fixed_label(sum_stack,"海况 · "+mode_info[0],18,table.MINT)
		txt(mode_info[2],15,IVORY,sum_stack)
		fixed_label(sum_stack,"航线种子 · "+str(arg[0]),16,Color("d1e2e7"))
		txt("新航程会替换当前进度，已获得的成就和船具图鉴将保留。",17,Color("d1e2e7"))
		harbor_action("确认开启新航程",table.command.bind("new",arg,""),list,"sail","sail")

func custom_seed():
	var v=seed.text.strip_edges().to_upper()
	var re=RegEx.create_from_string("^[A-Z0-9]{1,12}$")
	if not re.search(v):
		notice("请用 1～12 位字母或数字")
		return
	open("confirm",[v,launch_ship,launch_mode,false])

func random_seed():
	open("confirm",["N%d"%randi_range(100000,999999),launch_ship,launch_mode,false])

func card_name(c):
	var line=m.suitsCN[int(c.s)]+" "+table.rank_of(c.r)
	if c.foil:line+="  ·  "+m.foils[int(c.foil)][0]
	if c.get("temper"):line+="  ·  "+m.tempers[int(c.temper)][0]
	if c.get("mark"):line+="  ·  "+m.marks[int(c.mark)][0]
	return line

func record_score(value):
	# Journal entries store raw scores. Match Fleet.fmt before converting to int64.
	if value<1e11:return str(int(value))
	var exponent=floori(log(value)/log(10.))
	var digits=roundi(value/pow(10.,exponent)*1000.)
	if digits>=10000:
		digits=1000
		exponent+=1
	return "%.3fe%d"%[digits/1000.,exponent]

func guide():
	match current:
		"hands":
			frame("牌型与等级","点数 × 倍率   ·   先选 1～5 张牌，再点出牌")
			txt("参与计分的牌增加点数。J、Q、K 加 10 点，A 加 11 点。航程中可在港口升级牌型。",16)
			for i in m.hands.size():
				var h=m.hands[i]
				var lv=g.levels[i]
				var base=state.bases[i]
				var card_p=harbor_panel(list,Color("0f2839"),Color("29485b"),0,11)
				var line=harbor_line(card_p,10)
				var info=harbor_stack(line,2)
				info.size_flags_vertical=SIZE_SHRINK_CENTER
				var head=harbor_line(info,8)
				fixed_label(head,h[0],20,IVORY)
				fixed_label(head,"Lv.%d"%lv,15,BRASS)
				txt(h[5],14,Color("b6cfd6"),info)
				var nums=harbor_line(line,4)
				nums.size_flags_horizontal=SIZE_SHRINK_END
				nums.size_flags_vertical=SIZE_SHRINK_CENTER
				var a_l=fixed_label(nums,"%d"%base[0][0],21,table.BLUE)
				a_l.add_theme_font_override("font",table.NUM)
				fixed_label(nums,"×",16,PALE)
				var b_l=fixed_label(nums,"%d"%base[0][1],21,Color("ffac7e"))
				b_l.add_theme_font_override("font",table.NUM)
			nav_row("deck","查看牌库","按花色预览剩余与已用牌",open.bind("deck"))
		"deck":
			var in_hand=g.hand.size()
			var left_cnt=g.stack.size()
			var used_cnt=maxi(0,g.deck.size()-in_hand-left_cnt)
			frame("牌库","待抽 %d   ·   手牌 %d   ·   已用 %d   ·   共 %d"%[left_cnt,in_hand,used_cnt,g.deck.size()])
			if table.rules.dev() and not state.practice:
				harbor_action("自由调牌",open.bind("dev_deck"),list,"upgrade","knot").face_height=46
			for s in 4:
				var group=g.deck.filter(func(c):return int(c.s)==s)
				if group.is_empty():continue
				group.sort_custom(func(a,b):return int(a.id)<int(b.id) if a.r==b.r else a.r>b.r)
				var band=harbor_line(list,8)
				var pip=TextureRect.new()
				pip.texture=table.suit_texture(s)
				pip.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
				pip.custom_minimum_size=Vector2(18,18)
				pip.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				pip.modulate=Color("ff8582") if s in [1,3] else table.LIGHT
				pip.mouse_filter=MOUSE_FILTER_IGNORE
				band.add_child(pip)
				fixed_label(band,"%s  %d 张"%[m.suitsCN[s],group.size()],18,IVORY)
				var grid=yard_grid()
				for c in group:
					var loc="手牌" if c.id in g.hand else ("待抽" if c.id in g.stack else "已用")
					var tile=yard_view(c,grid)
					tile.badge_text=loc
					tile.badge_color=table.GOLD if loc=="手牌" else (table.MINT if loc=="待抽" else Color("869ca6"))
					tile.dimmed=loc=="已用"
		"journal":
			frame("航海战绩","最远 %d 段   ·   单手最高 %s 分"%[state.log.furthest,record_score(table.prefs.best)])
			if state.last:go("上手复盘    "+state.last.total,"review",null,true)
			go("船具图鉴","atlas")
			heading("成就   %d / %d"%[state.log.badges.size(),state.badges.size()])
			for b in state.badges:
				txt(("已获   " if b[2] else "未获   ")+b[0]+"    ·    "+b[1],16,table.GOLD if b[2] else table.LIGHT)
			heading("最近航程")
			for run in state.log.runs:
				txt("%s    ·    %d 段    ·    单手 %s 分"%[run.seed,run.legs,record_score(run.best)])
		"map":
			frame("航线","第 %d 段   ·   "%(g.leg+1)+state.port+"   ·   目标 "+state.goal)
			if state.hazard:row(state.hazard[1]+"   "+state.hazard[2])
			for i in state.map.size():
				var region=state.map[i]
				txt(region[0]+"   ·   "+region[2]+"\n"+region[1],18,table.GOLD if floori(g.leg/3.)==i else table.LIGHT)
			heading("无尽海")
			txt("穿过第八海域后，可继续挑战更高目标。")
			go("查看牌库","deck")
		"review","breakdown":
			var p=state.last if current=="review" else table.preview
			if not p:
				frame("计分明细","尚未记录出牌")
				return
			frame("上手复盘" if current=="review" else "本手预览",m.hands[int(p.h)][0]+"    ·    "+p.total+" 分")
			var first=p.steps[0]
			var final_step=p.steps[-1]
			if current=="breakdown":
				if state.hazard:
					var hbox=harbor_panel(list,Color("231a1c"),Color("c47d64"),3,10)
					var hz_stack=harbor_stack(hbox,4)
					fixed_label(hz_stack,"本段风暴限制 · "+state.hazard[1],17,Color("ffb89a"))
					txt(state.hazard[2],15,IVORY,hz_stack)
				var sum_box=harbor_panel(list,Color("0f2839"),Color("2f5569"),0,10)
				var sum_stack=harbor_stack(sum_box,4)
				txt("起步  %s × %s   ›   最终  %s × %s"%[first.left,first.right,final_step.left,final_step.right],17,table.GOLD,sum_stack)
				txt("金色勾计入点数与词条，蓝色横线仅用于凑足出牌张数。",15,Color("c8dde3"),sum_stack)
				if p.err:
					var ebox=harbor_panel(list,Color("2e191e"),Color("e5968b"),0,10)
					txt(p.err,16,Color("ffd0c4"),ebox)
			else:
				replay_context=p
				replay_index=0
				var pin=replay_pin_box if is_instance_valid(replay_pin_box) else list
				var head_box=harbor_panel(pin,Color("0e2536"),Color("c49c5d"),3,10)
				var hstack=harbor_stack(head_box,6)
				txt("起步  %s × %s   ›   最终  %s × %s"%[first.left,first.right,final_step.left,final_step.right],15,BRASS,hstack)
				replay_label=txt("",18,table.MINT,hstack)
				replay_progress=ProgressBar.new()
				replay_progress.show_percentage=false
				replay_progress.custom_minimum_size.y=8
				replay_progress.max_value=maxi(1,p.steps.size()-1)
				replay_progress.add_theme_stylebox_override("background",style(Color("081924"),Color("294a5e"),0))
				replay_progress.add_theme_stylebox_override("fill",style(table.MINT,Color.TRANSPARENT,0))
				hstack.add_child(replay_progress)
				var controls=HBoxContainer.new()
				controls.add_theme_constant_override("separation",8)
				pin.add_child(controls)
				var prev_b=harbor_action("上一步",replay_move.bind(-1),controls,"plain")
				prev_b.face_height=42
				prev_b.custom_minimum_size=Vector2(75,54)
				replay_button=harbor_action("播放",replay_toggle,controls,"sail")
				replay_button.face_height=42
				replay_button.custom_minimum_size=Vector2(75,54)
				var next_b=harbor_action("下一步",replay_move.bind(1),controls,"plain")
				next_b.face_height=42
				next_b.custom_minimum_size=Vector2(75,54)
				replay_timer=Timer.new()
				replay_timer.wait_time=.42
				replay_timer.timeout.connect(replay_advance)
				add_child(replay_timer)
				replay_list_box=VBoxContainer.new()
				replay_list_box.add_theme_constant_override("separation",6)
				replay_list_box.size_flags_horizontal=SIZE_EXPAND_FILL
				list.add_child(replay_list_box)
				build_replay_list()
				replay_update()
				return
			heading("完整计分步骤")
			for step in p.steps:
				txt(step.name+"   "+step.get("add","")+"     "+step.left+" × "+step.right,16,table.GOLD if step.get("source") else table.LIGHT)
		"tide":
			frame("顺风与破浪","顺风   ·   "+m.suitsCN[int(g.breeze)]+"     潮能 %d / %d"%[g.tide,state.cap])
			txt("每张参与计分的顺风牌通常积 1 格潮能。出牌前点乘风可花 3 格，让本手倍率翻倍。",16,Color("d1e2e7"))
			if g.status=="play":
				var nav_ok=g.tide>=2
				var nav_b=harbor_action("花 2 格潮能换一次弃牌" if nav_ok else "潮能不足（需 2 格）",table.command.bind("navigate",[]) if nav_ok else Callable(),list,"sail")
				nav_b.face_height=48
			heading("蓄浪   %d / 3"%g.wave)
			txt("打出顺子或更高牌型、触发至少三件船具、或一手获得至少 2 格潮能，均可蓄一层浪。蓄满后，下一手自动破浪，倍率 ×%d。"%[3 if g.rig else 2],16,Color("d1e2e7"))
			harbor_action("查看船具",open.bind("tools"),list,"plain","deck").face_height=46
		"scroll":
			frame("航令","最多持有 2 份，在牌桌使用")
			if g.scrolls.is_empty():
				txt("当前没有航令，可在港口商店购买。",17,PALE)
			else:
				var sel=table.selection
				var sel_box=harbor_panel(list,Color("0f2839"),Color("2b4f64"),0,10)
				if sel.is_empty():
					txt("当前未选牌。星课、点金、幻影需先在牌桌选牌后再使用。",16,PALE,sel_box)
				else:
					var names=[]
					for cid in sel:names.append(card_name(g.deck[int(cid)]))
					txt("已选 %d 张："%(sel.size())+"、".join(names),16,BRASS,sel_box)
				for i in g.scrolls.size():
					var s_id=int(g.scrolls[i])
					var s=m.scrolls[s_id]
					var ready=true
					var reason="使用"
					if s_id==0 and g.tide>=state.cap:
						ready=false
						reason="潮能已满"
					elif s_id==3 and sel.is_empty():
						ready=false
						reason="先选牌"
					elif s_id in [4,5] and sel.size()!=1:
						ready=false
						reason="选 1 张牌"
					elif s_id==6 and g.coins<2:
						ready=false
						reason="金币不足"
					var panel=harbor_panel(list,Color("0f2839"),Color("2f5569") if ready else Color("203645"),3 if ready else 0,11)
					var line=harbor_line(panel,12)
					harbor_icon("scroll",line,32,Color("8ee8cf") if ready else Color("688491"))
					var info=harbor_stack(line,3)
					info.size_flags_vertical=SIZE_SHRINK_CENTER
					fixed_label(info,s[0],20,IVORY if ready else PALE)
					txt(s[1],15,Color("9fb9c2"),info)
					var use_btn=harbor_action(reason,table.command.bind("useScroll",[i,sel]) if ready else Callable(),line,"upgrade" if ready else "plain")
					use_btn.custom_minimum_size=Vector2(108,58)
					use_btn.size_flags_horizontal=SIZE_SHRINK_END
					use_btn.face_height=42
					use_btn.font_size=16
		"credits":
			frame("夜航牌局","Godot 4.5   ·   Night Passage")
			back_key="settings"
			txt("点牌选中或收回，再点出牌或弃牌。点计分区查看预计加分，点船具可以调整触发顺序。")
			txt("键盘 1～0 选牌，空格出牌或跳过计分，D 弃牌，B 乘风，Esc 返回。")
			txt(FileAccess.get_file_as_string("res://CREDITS.txt"),15)
			txt(Engine.get_license_text(),14)

func set_replay_button_text(s: String):
	if not is_instance_valid(replay_button):return
	if replay_button is Keycap:
		replay_button.caption=s
		replay_button.queue_redraw()
	else:
		replay_button.text=s

func replay_groups(steps: Array) -> Array:
	var groups=[]
	var i=0
	while i<steps.size():
		var s=steps[i]
		var key=str(s.get("source",""))+"|"+str(s.name)
		var j=i+1
		while j<steps.size() and (str(steps[j].get("source",""))+"|"+str(steps[j].name))==key:
			j+=1
		groups.append({"start":i,"end":j-1,"count":j-i,"key":"%d_%s"%[i,key]})
		i=j
	return groups

func build_replay_list():
	if not is_instance_valid(replay_list_box) or replay_context.is_empty():return
	for ch in replay_list_box.get_children():
		replay_list_box.remove_child(ch)
		ch.queue_free()
	replay_step_nodes={}
	var steps=replay_context.steps
	for grp in replay_groups(steps):
		var collapsible=grp.count>=3
		var expanded=bool(replay_expanded.get(grp.key,false))
		if collapsible and not expanded:
			var first_s=steps[grp.start]
			var last_s=steps[grp.end]
			var active=replay_index>=grp.start and replay_index<=grp.end
			var gb=card_button(func():
				replay_expanded[grp.key]=true
				build_replay_list()
				replay_update()
			,active,46,8)
			gb.name="ReplayGroup_%d"%grp.start
			replay_list_box.add_child(gb)
			var gl=harbor_line(gb,8)
			gl.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
			gl.offset_left=10
			gl.offset_right=-10
			var g_lbl=fixed_label(gl,"%s × %d 次"%[first_s.name,grp.count],16,BRASS if active else table.GOLD)
			g_lbl.size_flags_horizontal=SIZE_EXPAND_FILL
			g_lbl.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
			fixed_label(gl,"点开",14,PALE)
			var r_lbl=fixed_label(gl,"%s × %s"%[last_s.left,last_s.right],15,table.MINT if active else table.LIGHT)
			r_lbl.size_flags_horizontal=SIZE_SHRINK_END
			r_lbl.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
			for idx in range(grp.start,grp.end+1):
				replay_step_nodes[idx]=gb
		else:
			if collapsible:
				var hd=harbor_action("收起 %s × %d"%[steps[grp.start].name,grp.count],func():
					replay_expanded[grp.key]=false
					build_replay_list()
					replay_update()
				,replay_list_box,"link")
				hd.face_height=34
				hd.custom_minimum_size=Vector2(75,40)
			for idx in range(grp.start,grp.end+1):
				var step=steps[idx]
				var active=idx==replay_index
				var sb=card_button(replay_jump.bind(idx),active,42,7)
				sb.name="ReplayStep_%d"%idx
				replay_list_box.add_child(sb)
				var sl=harbor_line(sb,8)
				sl.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
				sl.offset_left=10
				sl.offset_right=-10
				fixed_label(sl,"%d."%(idx+1),14,BRASS if active else Color("8ba7b2"))
				var s_lbl=fixed_label(sl,step.name+" "+step.get("add",""),16,IVORY if active else (table.GOLD if step.get("source") else table.LIGHT))
				s_lbl.size_flags_horizontal=SIZE_EXPAND_FILL
				s_lbl.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
				var rl=fixed_label(sl,"%s × %s"%[step.left,step.right],15,table.MINT if active else PALE)
				rl.size_flags_horizontal=SIZE_SHRINK_END
				rl.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
				replay_step_nodes[idx]=sb
	harbor_drag_buttons(replay_list_box)

func replay_jump(idx: int):
	if replay_context.is_empty():return
	replay_index=clampi(idx,0,replay_context.steps.size()-1)
	replay_update()

func replay_update():
	if replay_context.is_empty():return
	var n=replay_context.steps.size()
	var step=replay_context.steps[replay_index]
	replay_label.text="%d / %d   %s %s   %s × %s"%[replay_index+1,n,step.name,step.get("add",""),step.left,step.right]
	if is_instance_valid(replay_progress):replay_progress.value=replay_index
	if is_instance_valid(replay_list_box):
		build_replay_list()
		if replay_step_nodes.has(replay_index) and is_instance_valid(scroll):
			scroll.call_deferred("ensure_control_visible",replay_step_nodes[replay_index])

func replay_move(delta):
	replay_index=clampi(replay_index+delta,0,replay_context.steps.size()-1)
	replay_update()

func replay_advance():
	if replay_index < replay_context.steps.size()-1:replay_move(1)
	if replay_index >= replay_context.steps.size()-1:
		replay_timer.stop()
		set_replay_button_text("重播")

func replay_toggle():
	if replay_timer.is_stopped():
		if replay_index >= replay_context.steps.size()-1:
			replay_index=0
			replay_update()
		replay_timer.start()
		set_replay_button_text("暂停")
	else:
		replay_timer.stop()
		set_replay_button_text("播放")

func ranked_builds():
	var ranked=[]
	for i in m.builds.size():
		var plan=m.builds[i]
		var owned=0
		var available=0
		var first=plan.keys.size()
		for k in plan.keys:
			if k in g.items:owned+=1
			elif g.stock.any(func(it):return it and it.type=="relic" and it.k==k):
				available+=1
				first=mini(first,plan.keys.find(k))
		ranked.append({"id":i,"owned":owned,"available":available,"first":first})
	ranked.sort_custom(func(a,b):
		if a.owned!=b.owned:return a.owned>b.owned
		if a.available!=b.available:return a.available>b.available
		if a.first!=b.first:return a.first<b.first
		return a.id<b.id)
	return ranked

func inspect_build_gear(k,source):
	var item=gear_offer(k)
	item.origin=current
	item.return_to={"offset":scroll.scroll_vertical,"focus":source}
	open("inspect_stock",item)

func build_card(entry):
	var plan=m.builds[entry.id]
	var panel=harbor_panel(list,Color("102b3b"),LINE,0,10)
	panel.name="Build%d"%entry.id
	var stack=harbor_stack(panel,6)
	var bar=harbor_line(stack,12)
	var name_label=fixed_label(bar,plan.name,22,IVORY)
	name_label.size_flags_horizontal=SIZE_EXPAND_FILL
	if entry.available:
		fixed_label(bar,("在售 %d" if g.status=="store" else "已锁 %d")%entry.available,16,BRASS)
	fixed_label(bar,"已装 %d / %d"%[entry.owned,plan.keys.size()],16,table.MINT if entry.owned else PALE)
	var tiles=harbor_line(stack,5)
	for k in plan.keys:
		var item=gear_offer(k)
		var owned=k in g.items
		var found=item.slot>=0
		var status="已装" if owned else "未装"
		if found:status="已锁" if g.stock[item.slot].get("locked",false) else "%d 金币"%item.price
		var ink=table.MINT if owned else (BRASS if found else Color("94aebb"))
		var tile=Button.new()
		tile.name="Choice%d_%s"%[entry.id,k]
		tile.custom_minimum_size=Vector2(75,113)
		tile.size_flags_horizontal=SIZE_EXPAND_FILL
		tile.mouse_default_cursor_shape=CURSOR_POINTING_HAND
		tile.accessibility_name=plan.name+"，"+item.title+"，"+status+"，查看效果"
		tile.add_theme_stylebox_override("normal",style(Color("091e2d"),ink.darkened(.42) if owned or found else Color.TRANSPARENT,0))
		tile.add_theme_stylebox_override("hover",style(Color("1d4152"),ink,0))
		tile.add_theme_stylebox_override("pressed",style(Color("071825"),ink,0))
		tile.add_theme_stylebox_override("focus",StyleBoxEmpty.new())
		tiles.add_child(tile)
		tile.pressed.connect(inspect_build_gear.bind(k,tile.name))
		var face=harbor_stack(tile,1)
		face.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
		face.alignment=BoxContainer.ALIGNMENT_CENTER
		harbor_icon(k,face,58,Color.WHITE,true).size_flags_horizontal=SIZE_SHRINK_CENTER
		fixed_label(face,item.title,16,IVORY).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		fixed_label(face,status,15,ink).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	txt(plan.tip,16,Color("d1e2e7"),stack)
	var missing=plan.keys.size()-entry.owned
	var hint_text=("已集齐全部 5 件核心船具" if missing==0 else "尚差 %d 件（商店刷新、锁定或远洋箱获取）"%missing)
	hint_text+=" · " + ("点图标查看或免费试装" if (table.rules.dev() and not state.practice) else "点图标查看效果与购买")
	txt(hint_text,14,table.MINT if missing==0 else Color("a9c5ce"),stack)

func atlas_matches_kind(desc: String, kind: String) -> bool:
	if kind=="":return true
	if kind=="chips":return desc.contains("点数")
	if kind=="mult":return desc.contains("倍率") or desc.contains("×")
	if kind=="hold":return desc.contains("留牌") or desc.contains("留在手")
	if kind=="gold":return desc.contains("金币") or desc.contains("利息") or desc.contains("卖")
	if kind=="tide":return desc.contains("潮能") or desc.contains("顺风") or desc.contains("破浪")
	return true

func atlas_filter_refresh():
	if not is_instance_valid(atlas_results):return
	for ch in atlas_results.get_children():
		atlas_results.remove_child(ch)
		ch.queue_free()
	var q=atlas_query.strip_edges().to_lower()
	var shown=0
	for key in m.relics:
		var desc=m.relics[key]
		var tier=int(m.quality[key])
		var seen=key in state.log.seen
		if atlas_quality>=0 and tier!=atlas_quality:continue
		if atlas_seen==1 and not seen:continue
		if atlas_seen==2 and seen:continue
		if not atlas_matches_kind(desc[2],atlas_kind):continue
		if q!="" and not (desc[0]+" "+desc[2]+" "+m.qualities[tier][0]).to_lower().contains(q):continue
		shown+=1
		var b=row(desc[0]+"   ·   "+m.qualities[tier][0]+("   已发现" if seen else "   未发现")+"\n"+desc[2],Callable(),false,atlas_results)
		style_gear_row(b,key)
	if shown==0:txt("没有对应船具，请切换条件。",16,PALE,atlas_results)
	if is_instance_valid(atlas_count_label):
		atlas_count_label.text="已发现 %d / %d   ·   当前显示 %d 件"%[state.log.seen.size(),m.relics.size(),shown]
	harbor_drag_buttons(atlas_results)

func equipment():
	if current=="atlas":
		frame("船具图鉴","已发现 %d / %d"%[state.log.seen.size(),m.relics.size()])
		if table.platform.allow_text_input():
			var search=LineEdit.new()
			search.placeholder_text="搜索船具名称或效果"
			search.custom_minimum_size.y=46
			search.add_theme_font_override("font",table.small)
			search.add_theme_font_size_override("font_size",18)
			search.add_theme_stylebox_override("normal",style(Color("0b2030"),Color("3c6075"),10))
			search.add_theme_stylebox_override("focus",style(Color("0f293c"),BRASS,10))
			search.text=atlas_query
			search.text_changed.connect(func(v):
				atlas_query=v
				atlas_filter_refresh()
			)
			list.add_child(search)
		var qbar=harbor_line(list,6)
		for spec in [[-1,"全部"],[0,"普通"],[1,"稀有"],[2,"史诗"],[3,"传说"]]:
			var qb=harbor_action(spec[1],func():
				atlas_quality=spec[0]
				open("atlas")
			,qbar,"upgrade" if atlas_quality==spec[0] else "plain")
			qb.face_height=36
			qb.font_size=15
			qb.custom_minimum_size=Vector2(60,44)
		var sbar=harbor_line(list,6)
		for spec in [[0,"全部"],[1,"已发现"],[2,"未发现"]]:
			var sb=harbor_action(spec[1],func():
				atlas_seen=spec[0]
				open("atlas")
			,sbar,"upgrade" if atlas_seen==spec[0] else "plain")
			sb.face_height=36
			sb.font_size=15
			sb.custom_minimum_size=Vector2(68,44)
		var kbar=harbor_line(list,5)
		for spec in [["","全部"],["chips","点数"],["mult","倍率"],["hold","留牌"],["gold","金币"],["tide","潮能"]]:
			var kb=harbor_action(spec[1],func():
				atlas_kind=spec[0]
				open("atlas")
			,kbar,"upgrade" if atlas_kind==spec[0] else "plain")
			kb.face_height=34
			kb.font_size=14
			kb.custom_minimum_size=Vector2(54,42)
		atlas_count_label=txt("",15,table.MINT)
		atlas_results=VBoxContainer.new()
		atlas_results.add_theme_constant_override("separation",8)
		atlas_results.size_flags_horizontal=SIZE_EXPAND_FILL
		list.add_child(atlas_results)
		atlas_filter_refresh()
	elif current=="tools" or current=="builds":
		var ranked=ranked_builds()
		if current=="builds":
			frame("构筑推荐","已装和在售的搭配优先   ·   点船具看效果")
			back_key="tools"
			back_arg={"offset":0,"focus":"AllBuilds"}
			for entry in ranked:build_card(entry)
		else:
			frame("船具管理","从左到右触发    ·    已装 %d / %d"%[g.items.size(),state.slots])
			var band=harbor_section("构筑推荐")
			var more=harbor_action("全部 %d 套"%ranked.size(),open.bind("builds"),band,"link","arrow")
			more.name="AllBuilds"
			more.size_flags_horizontal=SIZE_SHRINK_END
			more.custom_minimum_size.x=154
			build_card(ranked[0])
		if arg is Dictionary:
			var opener=list.find_child(arg.focus,true,false)
			if opener:opener.call_deferred("grab_focus")
			scroll.set_deferred("scroll_vertical",arg.offset)
		if current=="builds":return
		var gear_band=harbor_section("已装船具")
		var atlas=harbor_action("船具图鉴",open.bind("atlas"),gear_band,"link","deck")
		atlas.size_flags_horizontal=SIZE_SHRINK_END
		atlas.custom_minimum_size.x=154
		for i in g.items.size():
			var k=g.items[i]
			gear_row(k,m.relics[k][0]+"   ·   "+m.qualities[int(m.quality[k])][0]+"\n"+m.relics[k][2],open.bind("gear",i))
		if not g.items:txt("点推荐中的在售船具，可以查看、锁定或购买。" if g.status=="store" else "在港口购买船具，点上方船具查看效果。")
		if table.rules.dev() and not state.practice:go("全船具试装   ·   不花金币","lab",null,true)
	else:
		var k=g.items[arg]
		var gear=m.relics[k]
		frame(gear[0],m.qualities[int(m.quality[k])][0]+"    ·    第 %d 位"%(arg+1))
		var top_card=harbor_panel(list,Color("102a3b").lerp(table.gear_tone(k),.08),table.gear_tone(k).darkened(.2),3,12)
		var tline=harbor_line(top_card,14)
		harbor_icon(k,tline,68,Color.WHITE,true)
		var tinfo=harbor_stack(tline,4)
		tinfo.size_flags_vertical=SIZE_SHRINK_CENTER
		fixed_label(tinfo,gear[0],23,IVORY)
		txt(gear[2],17,PALE,tinfo)
		if g.finish.has(k):
			fixed_label(tinfo,"已镀层  ·  "+m.foils[int(g.finish[k])][0],15,table.MINT)
		if g.items.size()>1:
			section_head("触发顺序","从左到右")
			var move_bar=harbor_line(list,10)
			var left_b=harbor_action("向左移一位",table.command.bind("shift",[arg,-1],"tools") if arg>0 else Callable(),move_bar,"plain")
			left_b.face_height=46
			left_b.font_size=17
			var right_b=harbor_action("向右移一位",table.command.bind("shift",[arg,1],"tools") if arg<g.items.size()-1 else Callable(),move_bar,"plain")
			right_b.face_height=46
			right_b.font_size=17
		if g.status=="store":
			section_head("船具镀层","出售时消失")
			for f in [1,2,3]:
				var fee=4*f
				var can_p=g.coins>=fee
				var pcard=harbor_panel(list,Color("0f2839"),Color("294a5e"),0,10)
				var pline=harbor_line(pcard,10)
				var pinfo=harbor_stack(pline,2)
				pinfo.size_flags_vertical=SIZE_SHRINK_CENTER
				fixed_label(pinfo,m.foils[f][0]+"镀层",19,IVORY)
				fixed_label(pinfo,m.foils[f][1],15,PALE)
				price_button(pline,table.command.bind("polish",[k,f]) if can_p else Callable(),"镀层",fee,m.foils[f][0],"upgrade")
			section_head("出售")
			var sell_b=harbor_action("出售船具   +%d 金币"%state.resale[arg],table.command.bind("sell",[arg]),list,"danger")
			sell_b.face_height=48
			sell_b.font_size=18

func gear_row(k,s,cb=Callable()):
	var b=row(s,cb)
	style_gear_row(b,k)
	return b

func style_gear_row(b,k):
	b.icon=table.gear_texture(k)
	# Read-only entries in the atlas retain the same saturated grade as the shelf.
	b.add_theme_color_override("icon_disabled_color",Color.WHITE)
	b.add_theme_constant_override("icon_max_width",44)
	b.add_theme_constant_override("h_separation",12)

# Only animate the illustration. Its row, text and controls stay in place.
func stamp_in(art,delay):
	if table.prefs.calm:return
	art.modulate.a=0.
	var tween=art.create_tween()
	tween.tween_interval(delay)
	tween.tween_callback(func():art.pivot_offset=art.size*.5)
	tween.tween_property(art,"scale",Vector2.ONE,.28).from(Vector2(.46,.46)).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.parallel().tween_property(art,"rotation",0.,.26).from(-.24).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tween.parallel().tween_property(art,"modulate:a",1.,.065)

func settle():
	var win=g.status!="lost"
	frame(("航段完成" if g.status=="won" else "穿越八海域") if win else "航程结束",state.port+"    ·    第 %d 段"%(g.leg+1))
	container.size.y=685
	container.position.y=128
	var stage=HBoxContainer.new()
	stage.add_theme_constant_override("separation",15)
	list.add_child(stage)
	var emblem=TextureRect.new()
	emblem.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	emblem.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	emblem.texture=table.EYE
	emblem.custom_minimum_size=Vector2(86,86)
	stage.add_child(emblem)
	if win and table.banked:stamp_in(emblem,.04)
	var stats=VBoxContainer.new()
	stats.size_flags_horizontal=SIZE_EXPAND_FILL
	stage.add_child(stats)
	txt("本段得分",16,table.LIGHT,stats)
	txt(state.score+"   /   "+state.goal,23,table.GOLD,stats)
	if g.win:
		txt("航费 %d    ·    余手 %d    ·    利息 %d"%[g.win.pay,g.win.spare,g.win.interest])
		heading("获得 %d 金币    ·    现有 %d 金币"%[g.win.sum,g.coins])
	if state.last:
		txt(m.hands[int(state.last.h)][0]+"    ·    本手 "+state.last.total+" 分")
		if state.last.triggered:
			var gallery=HBoxContainer.new()
			gallery.add_theme_constant_override("separation",12)
			list.add_child(gallery)
			for k in state.last.triggered:
				var stamp=TextureRect.new()
				stamp.texture=table.gear_texture(k)
				stamp.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
				stamp.custom_minimum_size=Vector2(58,61)
				stamp.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				gallery.add_child(stamp)
				if win and table.banked:stamp_in(stamp,.095+.038*stamp.get_index())
			var names=[]
			for k in state.last.triggered:names.append(m.relics[k][0])
			txt("船具    "+"  ·  ".join(names))
		harbor_action("复盘上手",open.bind("review"),list,"plain","arrow").face_height=46
	if g.status=="victory" and not state.practice:
		var endless=harbor_panel(list,Color("142c36"),BRASS,3,10)
		var estack=harbor_stack(endless,4)
		fixed_label(estack,"无尽海已开启",17,BRASS)
		txt("进入港口后可继续挑战：保留全部船具、牌库、牌型等级与金币，目标分逐段提高。",15,IVORY,estack)
	if state.unlocked:txt("解锁成就    "+"、".join(state.unlocked),17,table.MINT)
	if win and guide_active() and int(g.leg)==0:
		var tip_panel=harbor_panel(list,Color("1a2a24"),Color("c9a25c"),3,10)
		txt("新手提示：过关赚到金币了！点下方「进入港口」买件船具或升级牌型，让下一段更轻松。",15,Color("f3dfad"),tip_panel)
	if state.practice:
		harbor_action("选择其他计分演示",open.bind("demos"),list,"plain").face_height=46
		harbor_action("退出演示",table.start_session.bind(false),footer,"sail")
	if win and not state.practice:
		harbor_action("进入港口",table.command.bind("store"),footer,"sail")
	elif not state.practice:
		harbor_action("重新出航",open.bind("fleet"),footer,"sail")
	harbor_action("航海战绩",open.bind("journal"),list,"plain","cup").face_height=46

# Harbor components share the game's engraved icon language and text hierarchy.
# Buttons keep normal mouse/keyboard actions. Passing native touch-mouse events
# to ScrollContainer lets its scroll-begin notification cancel a pending tap.
func harbor_drag_buttons(node):
	for child in node.get_children():
		if child is BaseButton:
			child.mouse_filter=MOUSE_FILTER_PASS
			child.action_mode=BaseButton.ACTION_MODE_BUTTON_RELEASE
			if child is Button:child.add_theme_stylebox_override("focus",StyleBoxEmpty.new())
		elif child is Container and child.mouse_filter==MOUSE_FILTER_STOP:
			child.mouse_filter=MOUSE_FILTER_PASS
		harbor_drag_buttons(child)

func harbor_icon_texture(key,ink=Color.WHITE):
	var color=ink.to_html(false)
	var svg='<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24"><path fill="none" stroke="#'+color+'" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" d="'+table.engravings.paths[key]+'"/></svg>'
	return table.svg("harbor-"+key+"-"+color,svg)

func harbor_icon(key, target, side, tint=Color.WHITE, relic=false):
	var art=TextureRect.new()
	if relic:art.texture=table.gear_texture(key)
	elif key=="chest":art.texture=table.gear_stamp(key,-1)
	else:art.texture=harbor_icon_texture(key,tint)
	art.custom_minimum_size=Vector2(side,side)
	art.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.size_flags_vertical=SIZE_SHRINK_CENTER
	art.mouse_filter=MOUSE_FILTER_IGNORE
	target.add_child(art)
	return art

func harbor_stack(target,gap=6):
	var stack=VBoxContainer.new()
	stack.size_flags_horizontal=SIZE_EXPAND_FILL
	stack.add_theme_constant_override("separation",gap)
	stack.mouse_filter=MOUSE_FILTER_IGNORE
	target.add_child(stack)
	return stack

func harbor_line(target,gap=10):
	var line=HBoxContainer.new()
	line.add_theme_constant_override("separation",gap)
	line.mouse_filter=MOUSE_FILTER_IGNORE
	target.add_child(line)
	return line

func harbor_panel(target, fill, edge, rail=0, pad=12):
	var panel=PanelContainer.new()
	var skin=style(fill,edge,pad)
	if rail:skin.border_width_left=rail
	panel.add_theme_stylebox_override("panel",skin)
	panel.mouse_filter=MOUSE_FILTER_IGNORE
	target.add_child(panel)
	return panel

const Keycap=preload("res://keycap.gd")
const Dawn=preload("res://assets/quay.svg")
const IVORY=Color("fff1d4")
const BRASS=Color("f4cb83")
const PALE=Color("b7cbd0")
const LINE=Color("315060")

func harbor_action(label_text,cb,target,verb="plain",glyph=""):
	var b=Keycap.new()
	b.table=table
	b.role=verb
	b.caption=label_text
	b.glyph=glyph
	b.accessibility_name=label_text
	b.custom_minimum_size=Vector2(75,75)
	b.size_flags_horizontal=SIZE_EXPAND_FILL
	b.size_flags_vertical=SIZE_SHRINK_CENTER
	b.focus_mode=FOCUS_ALL
	if cb.is_valid():b.pressed.connect(cb)
	else:
		b.disabled=true
		b.focus_mode=FOCUS_NONE
	if verb=="sail":
		b.face_height=54
		b.font_size=23
	if verb=="link":b.font_size=19
	target.add_child(b)
	return b

func strip(parent,h,colour):
	var bar=ColorRect.new()
	bar.color=colour
	bar.mouse_filter=MOUSE_FILTER_IGNORE
	bar.custom_minimum_size.y=h
	parent.add_child(bar)
	return bar

func margin(target,l,r,t=0,b=0):
	var pad=MarginContainer.new()
	pad.mouse_filter=MOUSE_FILTER_IGNORE
	for pair in [["left",l],["right",r],["top",t],["bottom",b]]:
		pad.add_theme_constant_override("margin_"+pair[0],pair[1])
	target.add_child(pad)
	return pad

func fixed_label(parent,s,sz,ink):
	var l=txt(s,sz,ink,parent)
	l.autowrap_mode=TextServer.AUTOWRAP_OFF
	l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	return l

func quiet_scroll():
	scroll.follow_focus=true
	var bar=scroll.get_v_scroll_bar()
	for s in ["scroll","scroll_focus"]:
		bar.add_theme_stylebox_override(s,style(Color("0d223088"),Color.TRANSPARENT,2))
	for s in ["grabber","grabber_highlight","grabber_pressed"]:
		var thumb=style(Color("7ba8b8") if s=="grabber" else Color("a8d2e0"),Color.TRANSPARENT,0)
		thumb.set_border_width_all(0)
		thumb.set_corner_radius_all(3)
		thumb.set_content_margin_all(3.0)
		bar.add_theme_stylebox_override(s,thumb)

func flat_port():
	var skin=StyleBoxFlat.new()
	skin.bg_color=Color("0a1f2d")
	return skin

func port_page(key):
	var route=key=="routes"
	back_key=harbor_tab
	back_arg=null
	var port_bg=ColorRect.new()
	port_bg.color=Color("0a1f2d")
	port_bg.mouse_filter=MOUSE_FILTER_IGNORE
	scrim=port_bg
	add_child(port_bg)
	apply_bleed(port_bg)
	container=PanelContainer.new()
	container.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	container.add_theme_stylebox_override("panel",flat_port())
	add_child(container)
	var stack=harbor_stack(container,0)
	var scene=TextureRect.new()
	scene.texture=Dawn
	scene.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	scene.custom_minimum_size.y=158
	scene.mouse_filter=MOUSE_FILTER_IGNORE
	stack.add_child(scene)
	var left=harbor_stack(scene,3)
	left.position=Vector2(26,17)
	left.size=Vector2(274,126)
	var place=harbor_line(left,9)
	harbor_icon("compass",place,21,BRASS)
	fixed_label(place,state.port+"   ·   第 %d 海域"%(int(g.leg)/3+1),17,BRASS)
	title=fixed_label(left,"",37,IVORY)
	title.add_theme_color_override("font_shadow_color",Color("030e1c"))
	title.add_theme_constant_override("shadow_offset_y",2)
	var purse=harbor_line(left,9)
	var coin=harbor_icon("star",purse,24,BRASS)
	coin.texture=table.key_icon("coin")
	sub=fixed_label(purse,"",19,PALE)
	var guide_key=harbor_action("",open.bind("tutorial"),scene,"helm","light")
	guide_key.position=Vector2(384,0)
	guide_key.accessibility_name="玩法指引"
	var settings_key=harbor_action("",open.bind("settings"),scene,"helm","helm")
	settings_key.position=Vector2(461,0)
	settings_key.accessibility_name="设置"
	if guide_active() and int(g.leg)<=1:
		var port_tip=""
		if route:
			port_tip="新手提示：首航建议选「安全航线」，想多赚金币可选「险道」 ›"
		elif key=="store":
			port_tip="新手提示：点船具图看效果，买 1 件船具再到「船坞」升牌型 ›" if g.items.is_empty() else "已买好船具！可去「船坞」升牌型，或点下方「离港选航线」 ›"
		elif key=="services":
			port_tip="新手提示：升级常用牌型或点「改牌」强化单牌，配好就能离港 ›"
		elif key=="tools":
			port_tip="新手提示：看「构筑推荐」找船具搭配，或点已装船具调顺序 ›"
		if port_tip:
			var tip_btn=Button.new()
			tip_btn.position=Vector2(302,78)
			tip_btn.size=Vector2(224,68)
			tip_btn.add_theme_stylebox_override("normal",style(Color("0b2231e0"),Color("c9a25ccc"),8))
			tip_btn.add_theme_stylebox_override("hover",style(Color("153244ec"),BRASS,8))
			tip_btn.add_theme_stylebox_override("pressed",style(Color("091b27ee"),table.MINT,8))
			tip_btn.add_theme_stylebox_override("focus",StyleBoxEmpty.new())
			tip_btn.add_theme_font_override("font",table.small)
			tip_btn.add_theme_font_size_override("font_size",13)
			tip_btn.add_theme_color_override("font_color",Color("f5e0ad"))
			tip_btn.add_theme_color_override("font_hover_color",IVORY)
			tip_btn.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
			tip_btn.alignment=HORIZONTAL_ALIGNMENT_LEFT
			tip_btn.text=port_tip
			tip_btn.mouse_default_cursor_shape=CURSOR_POINTING_HAND
			tip_btn.pressed.connect(open.bind("tutorial"))
			scene.add_child(tip_btn)
	strip(stack,1,Color("95784f"))
	if not route:
		var tabs=harbor_line(stack,0)
		for item in [["store","货架","anchor"],["services","船坞","knot"],["tools","船具管理","deck"]]:
			var t=harbor_action(item[1],open.bind(item[0]),tabs,"tab",item[2])
			t.current_tab=key==item[0]
			t.accessibility_name+=("，当前" if t.current_tab else "")
		strip(stack,1,LINE)
	scroll=ScrollContainer.new()
	scroll.size_flags_vertical=SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	scroll.scroll_deadzone=12
	stack.add_child(scroll)
	quiet_scroll()
	var inset=margin(scroll,24,22,0,14)
	inset.size_flags_horizontal=SIZE_EXPAND_FILL
	list=harbor_stack(inset,0)
	list.mouse_filter=MOUSE_FILTER_PASS
	if key=="store":supplies()
	elif key=="tools":
		equipment()
	else:harbor()
	title.text="选择航线" if route else ("船具管理" if key=="tools" else "港口商店")
	hint="%d 金币    ·    船具 %d / %d"%[g.coins,g.items.size(),state.slots]
	sub.text=hint
	harbor_drag_buttons(list)
	strip(stack,1,Color("806c51"))
	footer=harbor_line(margin(stack,24,24,9,11),12)
	footer.alignment=BoxContainer.ALIGNMENT_CENTER
	if route:
		var back_btn=harbor_action("返回港口",back,footer,"plain","anchor")
		back_btn.custom_minimum_size.x=204
		back_btn.size_flags_horizontal=SIZE_SHRINK_CENTER
	else:
		if not g.eventDone:harbor_action("港口奇遇",open.bind("event"),footer,"link","star")
		if table.rules.dev() and not state.practice:harbor_action("试装",open.bind("lab"),footer,"link")
		var depart=harbor_action("离港选航线",open.bind("routes"),footer,"sail","sail")
		depart.size_flags_horizontal=SIZE_SHRINK_CENTER
		depart.custom_minimum_size.x=235

func harbor_section(name,detail=""):
	var band=harbor_line(list,11)
	band.custom_minimum_size.y=58
	fixed_label(band,name,20,BRASS)
	var rule=strip(band,1,LINE)
	rule.size_flags_horizontal=SIZE_EXPAND_FILL
	rule.size_flags_vertical=SIZE_SHRINK_CENTER
	if detail:fixed_label(band,detail,17,PALE)
	return band

func price_button(parent,cb,action,fee,thing,verb="buy"):
	var blocked=not cb.is_valid()
	var text=action if not blocked else "差 %d"%maxi(0,fee-g.coins)
	var btn=harbor_action(text,cb,parent,verb,"coin")
	btn.amount=str(int(fee))
	btn.font_size=18
	btn.size_flags_horizontal=SIZE_SHRINK_END
	btn.custom_minimum_size.x=122 if fee<10 and text.length()<=3 else 144
	btn.face_height=46
	btn.accessibility_name="%s，%s，%d 金币"%[thing,action,fee]
	return btn

func gear_offer(k):
	var r=m.relics[k]
	var item={"title":r[0],"detail":r[2],"badge":m.qualities[int(m.quality[k])][0],
		"key":k,"tint":table.gear_tone(k),"relic":true,"slot":-1}
	for i in g.stock.size():
		var offer=g.stock[i]
		if not offer or offer.type!="relic" or offer.k!=k:continue
		item.slot=i
		item.price=int(offer.price)
		if g.status!="store":break
		var full=g.items.size()>=int(state.slots)
		item.action="换装" if full else ("购买" if g.coins>=item.price else "金币不足")
		item.buy=open.bind("exchange",i) if full else (table.command.bind("buy",[i],"supplies") if g.coins>=item.price else Callable())
		break
	return item

func toggle_lock(i,k,locked):
	var page=current
	var info=arg
	var tab=harbor_tab
	var shelf=shelf_offset
	var offset=scroll.scroll_vertical
	var focused=get_viewport().gui_get_focus_owner()
	var restore=focused!=null and focused.name=="Lock%d"%i
	if not table.command("lockGear",[i,k,locked]):return
	if page=="inspect_stock":
		# Saving the command rebuilds the store. Keep the original return location.
		open(page,info)
		harbor_tab=tab
		shelf_offset=shelf
	if restore:container.find_child("Lock%d"%i,true,false).call_deferred("grab_focus")
	scroll.set_deferred("scroll_vertical",offset)

func lock_button(parent,item):
	var i=item.slot
	var locked=g.stock[i].get("locked",false)
	var button=harbor_action("已锁" if locked else "锁定",toggle_lock.bind(i,item.key,not locked),parent,"lock","lock" if locked else "unlock")
	button.name="Lock%d"%i
	button.size_flags_horizontal=SIZE_SHRINK_CENTER
	button.accessibility_name=("解锁" if locked else "锁定")+item.title+"，免费"
	button.tooltip_text="解锁后可换货" if locked else "免费锁定，刷新和离港都保留"

func product_card(item):
	var layout=harbor_line(list,6 if item.relic else 12)
	layout.custom_minimum_size.y=109
	var inspect=Button.new()
	inspect.accessibility_name="查看 "+item.title+"，"+item.badge+"，"+item.detail
	inspect.custom_minimum_size.y=96
	inspect.size_flags_horizontal=SIZE_EXPAND_FILL
	inspect.mouse_default_cursor_shape=CURSOR_POINTING_HAND
	inspect.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
	inspect.add_theme_stylebox_override("hover",style(Color("132e3e"),Color.TRANSPARENT,0))
	inspect.add_theme_stylebox_override("pressed",style(Color("081923"),Color.TRANSPARENT,0))
	inspect.add_theme_stylebox_override("focus",StyleBoxEmpty.new())
	inspect.pressed.connect(open.bind("inspect_stock",item))
	layout.add_child(inspect)
	var info=harbor_line(inspect,11)
	info.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	info.offset_left=3
	harbor_icon(item.key,info,62,item.tint,item.relic)
	var about=harbor_stack(info,3)
	about.size_flags_vertical=SIZE_SHRINK_CENTER
	var grade=harbor_line(about,12)
	fixed_label(grade,item.title,23,IVORY)
	var tier=fixed_label(grade,item.badge,18 if item.relic else 16,item.tint.lightened(.1))
	tier.size_flags_vertical=SIZE_SHRINK_CENTER
	if item.relic and item.key in fresh_relics:
		var nb=harbor_panel(grade,Color("163d3d"),table.MINT,0,3)
		fixed_label(nb,"新",13,table.MINT)
	var abstract=txt(item.detail,18,PALE,about)
	abstract.custom_minimum_size.y=44
	abstract.max_lines_visible=2
	abstract.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	abstract.add_theme_constant_override("line_spacing",-1)
	if item.relic:lock_button(layout,item)
	price_button(layout,item.buy,item.action,item.price,item.title)
	strip(list,1,Color("243f4d"))

func dev_swap_gear(old_key,new_key,origin,return_to):
	if table.command("tryGear",[old_key,false]):
		table.command("tryGear",[new_key,true],origin,return_to)

func dev_swap_page():
	var target_key=arg.key
	var origin=arg.get("origin","builds")
	var ret=arg.get("return_to")
	back_key=origin
	back_arg=ret
	frame("替换装上",m.relics[target_key][0]+"   ·   选一件卸下")
	txt("开发者免费替换，不计作出售。卸下的船具会失去镀层。",16,PALE)
	for i in g.items.size():
		var k=g.items[i]
		gear_row(k,m.relics[k][0]+"   ·   "+m.qualities[int(m.quality[k])][0]+"\n"+m.relics[k][2],
			dev_swap_gear.bind(k,target_key,origin,ret))

func inspect_stock():
	var item=arg
	var sale=item.has("buy")
	var gear_sale=sale and item.relic
	var dev_mode=table.rules.dev() and not state.practice and item.relic
	var owned=item.key in g.items
	var full=g.items.size()>=int(state.slots)
	back_key=item.get("origin","store")
	back_arg=item.get("return_to")
	var status=item.badge
	if sale:status+="    ·    %d 金币"%item.price
	elif owned:status+="    ·    已装备"
	elif dev_mode:status+="    ·    开发可装"
	elif item.slot>=0:status+="    ·    已锁定，下港可买"
	elif g.status=="store":status+="    ·    本港未售"
	frame(item.title,status)
	if item.relic:sub.add_theme_color_override("font_color",item.tint)
	title.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	sub.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	var art=harbor_icon(item.key,list,96,item.tint,item.relic)
	art.size_flags_horizontal=SIZE_SHRINK_CENTER
	txt(item.detail,21,IVORY).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	if item.has("note"):txt(item.note,18,PALE).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	harbor_action("返回",back,footer,"link")
	if not sale:
		if dev_mode:
			strip(list,1,LINE)
			if owned:
				txt("当前已装 · 开发者可随时卸下",17,table.MINT).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
				harbor_action("卸下",table.command.bind("tryGear",[item.key,false],back_key,back_arg),footer,"danger")
			elif full:
				txt("船具已满 %d / %d · 可选一件替换"%[g.items.size(),state.slots],17,BRASS).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
				harbor_action("替换装上",open.bind("dev_swap",{"key":item.key,"origin":back_key,"return_to":back_arg}),footer,"sail")
			else:
				txt("开发者版 · 0 金币直接装上",17,table.MINT).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
				harbor_action("免费装上",table.command.bind("tryGear",[item.key,true],back_key,back_arg),footer,"sail")
		return
	var balance=g.coins-item.price
	var after="购买后剩 %d 金币"%balance if balance>=0 else "还差 %d 金币"%(-balance)
	if item.action=="换装":after="船具已满，先比较换装"
	strip(list,1,LINE)
	txt("余额 %d    ·    "%g.coins+after,18,BRASS).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	if gear_sale:
		txt("锁定免费，刷新或离港后原价保留。",17,PALE).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		lock_button(footer,item)
	var buy=harbor_action(item.action,item.buy,footer,"sail")
	buy.accessibility_name="%s，%s，%d 金币"%[item.title,item.action,item.price]
	if dev_mode and not owned and (g.coins<item.price or full):
		if full:
			harbor_action("替换装上",open.bind("dev_swap",{"key":item.key,"origin":back_key,"return_to":back_arg}),footer,"upgrade")
		else:
			harbor_action("免费装上",table.command.bind("tryGear",[item.key,true],back_key,back_arg),footer,"upgrade")

func stock_rows(kind,dest):
	for idx in state.shop.stockGroups[kind]:
		var i=int(idx)
		var item=g.stock[i]
		if kind=="relic":product_card(gear_offer(item.k))
		elif kind=="lesson":lesson_row(int(item.k),int(item.price),"buy",[i],dest)

func upgrade_card(name,detail,key,fee,cb,blocked="金币不足",values=[]):
	var row=harbor_line(list,14)
	row.custom_minimum_size.y=108
	harbor_icon(key,row,43,Color("94d5c3"))
	var stack=harbor_stack(row,5)
	stack.size_flags_vertical=SIZE_SHRINK_CENTER
	var line=harbor_line(stack,12)
	fixed_label(line,name,22,IVORY)
	if values:
		fixed_label(line,detail.replace("牌型  ·  ",""),17,PALE)
		var progress=harbor_line(stack,14)
		for i in 2:
			if i:harbor_icon("arrow",progress,23,Color("7c9f9f"))
			var points=fixed_label(progress,"%d×%d"%[values[i][0],values[i][1]],23,Color("a9c3ca") if not i else Color("91ebce"))
			points.add_theme_font_override("font",table.NUM)
	elif detail:
		txt(detail,18,PALE,stack)
	price_button(row,cb,"升级",fee,name,"upgrade")
	strip(list,1,Color("274452"))

func route_option(index:int,name:String,detail:String,icon:String,tone:Color):
	var option=Button.new()
	option.custom_minimum_size.y=147
	option.mouse_default_cursor_shape=CURSOR_POINTING_HAND
	option.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
	option.add_theme_stylebox_override("hover",style(Color("122f40"),Color.TRANSPARENT,0))
	option.add_theme_stylebox_override("pressed",style(Color("163947"),Color.TRANSPARENT,0))
	option.add_theme_stylebox_override("focus",StyleBoxEmpty.new())
	var goal=state.shop.routes[index]
	option.accessibility_name=name+"，"+detail+"，目标 "+goal
	option.pressed.connect(table.command.bind("next",[["safe","risk","skip"][index]]))
	list.add_child(option)
	var content=harbor_line(option,16)
	content.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	content.offset_left=13
	content.offset_right=-12
	harbor_icon(icon,content,42,tone)
	var about=harbor_stack(content,6)
	about.size_flags_vertical=SIZE_SHRINK_CENTER
	fixed_label(about,name,24,tone)
	txt(detail,18,PALE,about)
	var score=harbor_stack(content,1)
	score.size_flags_horizontal=SIZE_SHRINK_END
	score.size_flags_vertical=SIZE_SHRINK_CENTER
	score.custom_minimum_size.x=103
	fixed_label(score,"目标",16,PALE).horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	var n=txt(goal,27,IVORY,score)
	n.add_theme_font_override("font",table.NUM)
	n.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	harbor_icon("arrow",content,24,tone)
	strip(list,1,LINE)

func buy_lesson_with_toast(i,fee,op,args,dest):
	var old_lv=int(g.levels[i])
	if table.command(op,args,dest):
		pending_toast=""
		notice("已升级 %s 至等级 %d（-%d 金币）"%[m.hands[i][0],old_lv+1,fee],table.MINT)

func reroll_with_toast(fee,locked_count):
	var prev=[]
	for it in g.stock:
		if it and it.type=="relic":prev.append(it.k)
	last_stock_relics=prev
	if table.command("reroll",[],"supplies"):
		var added=[]
		for it in table.g.stock:
			if it and it.type=="relic" and not (it.k in prev):added.append(it.k)
		fresh_relics=added
		pending_toast=""
		var note="已刷新货架（-%d 金币"%fee
		note+=("，保留 %d 件已锁）"%locked_count) if locked_count else "）"
		open("supplies")
		notice(note,table.MINT)

func lesson_row(i,fee,op,args,dest):
	var base=state.bases[i]
	upgrade_card(m.hands[i][0],"牌型  ·  等级 %d"%g.levels[i],"deck",fee,
		buy_lesson_with_toast.bind(i,fee,op,args,dest) if g.coins>=fee else Callable(),"金币不足",base)

func harbor_category(name,description,key):
	var crate=key=="chest"
	var banner=margin(list,0,0,20,12)
	var line=harbor_line(banner,9)
	harbor_icon(key,line,35,Color("9cc3b6"))
	var title_label=txt(name,23,table.GOLD if crate else table.MINT,line)
	title_label.size_flags_horizontal=SIZE_EXPAND_FILL
	title_label.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	var note=txt(description,17,table.LIGHT,line)
	note.autowrap_mode=TextServer.AUTOWRAP_OFF
	note.vertical_alignment=VERTICAL_ALIGNMENT_CENTER

func supplies():
	var shop=state.shop
	frame("港口商店",state.port+"   ·   %d 金币   ·   船具 %d / %d"%[g.coins,g.items.size(),state.slots])
	var shelf=harbor_section("船具  ·  %d 件在售"%shop.stockGroups.relic.size(),"已锁 %d，离港保留"%shop.locked if shop.locked else "")
	var full=shop.locked==6
	var reroll=harbor_action("全部已锁" if full else "刷新  %d 金币"%shop.refresh,reroll_with_toast.bind(int(shop.refresh),int(shop.locked)) if not full and g.coins>=shop.refresh else Callable(),shelf,"link","refresh")
	reroll.size_flags_horizontal=SIZE_SHRINK_END
	reroll.custom_minimum_size.x=141
	reroll.font_size=17
	stock_rows("relic","supplies")
	if shop.stockGroups.relic.is_empty():txt("船具暂时售罄，可刷新货架。")
	if g.ship==2 and int(g.leg)%3==2 and not g.bonus:act("领取海盗补给","supply",["bonus",0],"supplies")
	harbor_category("远洋箱","三选一","chest")
	if not g.crate:
		var sealed=harbor_action("查看远洋箱  ·  打开不花金币",open.bind("crate"),list)
		sealed.art=table.gear_stamp("chest",-1)
		sealed.font_size=18
	else:txt("本港已选购远洋箱。")
	if not g.scrollBought:
		harbor_category("航令","任选一份","scroll")
		for i in m.scrolls.size():
			product_card({"title":m.scrolls[i][0],"detail":m.scrolls[i][1],"badge":"航令","key":"scroll","price":3,
				"action":"购买" if g.coins>=3 else "金币不足","relic":false,"tint":Color("99d4ba"),
				"buy":table.command.bind("supply",["scroll",i],"supplies") if g.coins>=3 else Callable(),"note":"每港可购买一份航令。"})

func reset_crate_ui():
	crate_key=""
	crate_revealed=0
	shelf_offset=0

func crate_signature():
	return "%s:%d:%s"%[g.seed,g.leg,",".join(state.shop.gifts)]

func reveal_crate(n):
	if current!="crate" or g.status!="store" or g.crate:return
	var first=crate_revealed
	crate_revealed=mini(crate_revealed+n,state.shop.gifts.size())
	if first==crate_revealed:return
	open("crate",first)
	table.fx.play("metalLatch",-15.,1.15)
	table.fx.play("pluck",-16.,1. if first==0 else 1.5)

func claim_crate(index):
	if current!="crate" or g.status!="store" or g.crate:return
	if crate_key!=crate_signature() or crate_revealed!=state.shop.gifts.size():return
	if g.coins<6 or g.items.size()>=int(state.slots):return
	table.command("supply",["cache",index],"store")

func crate_panel(first):
	back_key="store"
	frame("远洋箱","查看免费   ·   任选一件 6 金币   ·   余额 %d 金币"%g.coins)
	if g.status!="store" or g.crate:
		txt("本港已选购远洋箱。")
		return
	var key=crate_signature()
	if key!=crate_key:
		crate_key=key
		crate_revealed=0
	var gifts=state.shop.gifts
	var complete=crate_revealed==gifts.size()
	var full=g.items.size()>=int(state.slots)
	harbor_section("箱中船具","已揭晓 %d / %d"%[crate_revealed,gifts.size()])
	if complete and full:txt("船具已满，回港整理后可购买。")
	for i in gifts.size():
		if i<crate_revealed:
			var k=gifts[i]
			var tone=table.gear_tone(k)
			var panel=harbor_panel(list,Color("102737").lerp(tone,.06),tone.darkened(.29),3,9)
			var line=harbor_line(panel)
			var art=harbor_icon(k,line,52,Color("d5dce2"),true)
			if first!=null and i>=first:stamp_in(art,.02+.075*(i-first))
			var info=harbor_stack(line,2)
			txt(m.relics[k][0],22,table.CREAM,info)
			txt(m.qualities[int(m.quality[k])][0]+"  ·  "+m.relics[k][2],17,tone.lightened(.32),info)
			if complete:
				var eligible=not full and g.coins>=6
				var action_text="选购 6 金币" if eligible else ("船具已满" if full else "金币不足")
				var claim=harbor_action(action_text,claim_crate.bind(i) if eligible else Callable(),line,"buy")
				claim.custom_minimum_size.x=133
				claim.size_flags_horizontal=SIZE_SHRINK_END
				claim.font_size=17
		else:
			var masked=card_button(reveal_crate.bind(1),false,72,0)
			masked.accessibility_name="揭晓第 %d 件船具"%(i+1)
			list.add_child(masked)
			var line=harbor_line(masked,12)
			line.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
			line.offset_left=12
			line.offset_right=-12
			harbor_icon("compass",line,42,Color("8197a0"))
			var text=txt("船具 %d  ·  未揭晓"%(i+1),20,table.LIGHT,line)
			text.size_flags_horizontal=SIZE_EXPAND_FILL
			text.autowrap_mode=TextServer.AUTOWRAP_OFF
			text.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
			fixed_label(line,"点开",15,BRASS)
	if not complete:
		harbor_action("揭晓下一件",reveal_crate.bind(1),list)
		harbor_action("全部揭晓",reveal_crate.bind(gifts.size()),list)

func equipment_lab():
	frame("全船具试装","开发者版   ·   独立存档")
	txt("试装或卸下不花金币，也不计作出售。仍受船具槽限制，卸下会失去镀层。")
	if table.platform.allow_text_input():
		var filter=LineEdit.new()
		filter.placeholder_text="搜索名称、效果、品质或流派"
		filter.custom_minimum_size.y=49
		filter.add_theme_font_override("font",table.small)
		filter.add_theme_font_size_override("font_size",19)
		filter.add_theme_stylebox_override("normal",style(Color("0b2030"),Color("3c6075"),12))
		filter.add_theme_stylebox_override("focus",style(Color("0f293c"),BRASS,12))
		list.add_child(filter)
		filter.text=lab_query
		filter.text_changed.connect(lab_filter)
	lab_slots_label=txt("",18,table.MINT)
	lab_results=VBoxContainer.new()
	lab_results.add_theme_constant_override("separation",8)
	list.add_child(lab_results)
	lab_filter(lab_query)

func lab_filter(value):
	lab_query=value
	var q=value.strip_edges().to_lower()
	for child in lab_results.get_children():
		lab_results.remove_child(child)
		child.queue_free()
	var matches=[]
	for build in m.builds:
		if q!="" and build.name.to_lower().contains(q):
			for k in build.keys:
				if k not in matches:matches.append(k)
	for k in m.relics:
		var r=m.relics[k]
		var quality=m.qualities[int(m.quality[k])][0]
		if (q=="" or (k+" "+r[0]+" "+r[2]+" "+quality).to_lower().contains(q)) and k not in matches:matches.append(k)
	var full=g.items.size()>=int(state.slots)
	lab_slots_label.text="已装 %d / %d    ·    找到 %d 件"%( [g.items.size(),state.slots,matches.size()] )
	for k in matches:
		var r=m.relics[k]
		var on=k in g.items
		var verb="卸下" if on else ("槽位已满" if full else "0 金币试装")
		var b=row("%s   ·   %s   ·   %s\n%s"%[r[0],m.qualities[int(m.quality[k])][0],verb,r[2]],
			table.command.bind("tryGear",[k,not on],"lab") if on or not full else Callable(),false,lab_results)
		b.alignment=HORIZONTAL_ALIGNMENT_LEFT
		style_gear_row(b,k)

func score_demos():
	frame("计分演示","开发者版   ·   不保存，也不计成就")
	txt("使用固定牌局，退出会回到自己的开发者航程。",16,Color("d1e2e7"))
	harbor_action("普通一手   ·   10 分",table.start_session.bind("single"),list,"sail").face_height=48
	harbor_action("五船具连锁   ·   乘风破浪",table.start_session.bind("high"),list,"plain").face_height=46
	harbor_action("长连锁   ·   166 个计分步骤",table.start_session.bind("long"),list,"plain").face_height=46
	if state.practice:harbor_action("退出演示",table.start_session.bind(false),footer,"sail")

func yard_view(card,target,cb=Callable(),chosen=false):
	var tile=YardCard.new()
	tile.table=table
	tile.card=card
	tile.chosen=chosen
	tile.accessibility_name=card_name(card)+("，已选" if chosen else "")
	tile.custom_minimum_size=Vector2(78,118)
	tile.size_flags_horizontal=SIZE_EXPAND_FILL if target is GridContainer else SIZE_SHRINK_CENTER
	target.add_child(tile)
	tile.focus_mode=FOCUS_ALL if cb.is_valid() else FOCUS_NONE
	tile.disabled=not cb.is_valid()
	if cb.is_valid():tile.pressed.connect(cb)
	else:tile.mouse_filter=MOUSE_FILTER_IGNORE
	return tile

func yard_grid(target=null):
	var grid=GridContainer.new()
	grid.columns=5
	grid.add_theme_constant_override("h_separation",7)
	grid.add_theme_constant_override("v_separation",8)
	grid.mouse_filter=MOUSE_FILTER_PASS
	var host=target if target else list
	host.add_child(grid)
	return grid

func yard_pick(id):
	yard_selected=id
	open("alter",id)

func card_offer():
	var slots=state.shop.stockGroups.foil
	return g.stock[int(slots[0])] if slots else null

func card_effect(f,spark=0):
	if f==6 and spark:return "计分时倍率 +%d，每计分一手再多加 4"%(4*(spark+1))
	return ("计分时，" if f<=3 else "")+m.foils[int(f)][1]

func card_options(card):
	var offer=card_offer() if not card.foil else null
	var choices=range(1,m.foils.size())
	choices.erase(int(card.foil))
	if offer:
		choices.erase(int(offer.k))
		choices.push_front(int(offer.k))
	frame("单牌加成",card_name(card)+"   ·   选择后先对比变化，确认才扣金币")
	if card.foil:txt("当前为「%s」，选择新加成会替换它；不影响强化与印记。"%m.foils[int(card.foil)][0],16,BRASS)
	else:txt("与「强化」「印记」互不覆盖，每张牌可同时保留三种。",16,PALE)
	for f in choices:
		var special=offer!=null and int(offer.k)==f
		var fee=int(offer.price if special else state.shop.yardCosts.enchant)
		var allowed=special or g.repairs<state.shop.repairs
		var args=["offer",int(card.id),int(state.shop.stockGroups.foil[0])] if special else ["enchant",int(card.id),f]
		var cb=open.bind("yard_confirm",args) if allowed and g.coins>=fee else Callable()
		var line=harbor_line(list,12)
		var sample=card.duplicate()
		sample.foil=f
		yard_view(sample,line,cb)
		var content=harbor_stack(line,3)
		content.size_flags_vertical=SIZE_SHRINK_CENTER
		fixed_label(content,m.foils[f][0],21,BRASS if special else IVORY)
		txt(card_effect(f),16,table.LIGHT,content)
		var note="本港特惠 · 不占改造次数" if special else ("占 1 次改造" if allowed else "改造次数已用完")
		txt(note,14,table.MINT if special else PALE,content)
		var key=price_button(line,cb,"选择",fee,m.foils[f][0],"upgrade")
		if not allowed:key.caption="已用完"
		key.name="Effect%d"%f
		strip(list,1,LINE)

func dev_deck_page():
	frame("自由调牌","牌库 %d 张   ·   0 金币不限次数"%g.deck.size())
	harbor_action("添加新牌",open.bind("dev_add",0),list,"upgrade","star").face_height=46
	if g.status=="play" and not g.hand.is_empty():
		section_head("当前手牌","点牌调整")
		var hgrid=yard_grid()
		hgrid.name="DevHand"
		for id in g.hand:
			var tile=yard_view(g.deck[int(id)],hgrid,open.bind("dev_card",int(id)),true)
			tile.badge_text="手牌"
			tile.badge_color=table.GOLD
	for suit in 4:
		var group=g.deck.filter(func(c):return int(c.s)==suit)
		if group.is_empty():continue
		group.sort_custom(func(a,b):return int(a.id)<int(b.id) if a.r==b.r else a.r>b.r)
		var band=harbor_line(list,8)
		var pip=TextureRect.new()
		pip.texture=table.suit_texture(suit)
		pip.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
		pip.custom_minimum_size=Vector2(20,20)
		pip.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pip.modulate=Color("ff8582") if suit in [1,3] else table.LIGHT
		pip.mouse_filter=MOUSE_FILTER_IGNORE
		band.add_child(pip)
		fixed_label(band,"%s  %d 张"%[m.suitsCN[suit],group.size()],20,table.CREAM)
		var grid=yard_grid()
		grid.name="DevSuit%d"%suit
		for card in group:
			var cid=int(card.id)
			var in_h=cid in g.hand
			var tile=yard_view(card,grid,open.bind("dev_card",cid),in_h)
			if in_h:
				tile.badge_text="手牌"
				tile.badge_color=table.GOLD

func dev_card_page():
	var id=int(arg)
	if id<0 or id>=g.deck.size():
		open("dev_deck")
		return
	var card=g.deck[id]
	back_key="dev_deck"
	back_arg=null
	var loc="手牌" if id in g.hand else ("待抽" if id in g.stack else "已用")
	frame("自由改牌",card_name(card)+"   ·   "+loc+"   ·   0 金币")
	var preview_box=harbor_panel(list,Color("0f2839"),Color("2f5266"),0,12)
	var preview=harbor_line(preview_box,16)
	yard_view(card,preview,Callable(),true)
	var summary=harbor_stack(preview,5)
	summary.size_flags_vertical=SIZE_SHRINK_CENTER
	var f_idx=int(card.foil)
	var t_idx=int(card.get("temper",0))
	var m_idx=int(card.get("mark",0))
	fixed_label(summary,"加成："+(m.foils[f_idx][0] if f_idx else "无"),16,Color("ffe7a8") if f_idx else PALE)
	fixed_label(summary,"强化："+(m.tempers[t_idx][0] if t_idx else "无"),16,table.MINT if t_idx else PALE)
	fixed_label(summary,"印记："+(m.marks[m_idx][0] if m_idx else "无"),16,Color("e5beff") if m_idx else PALE)
	fixed_label(summary,"牌库 %d 张"%g.deck.size(),14,PALE)
	var acts=GridContainer.new()
	acts.columns=2
	acts.add_theme_constant_override("h_separation",8)
	acts.add_theme_constant_override("v_separation",6)
	acts.mouse_filter=MOUSE_FILTER_PASS
	list.add_child(acts)
	harbor_action("复制 +1",table.command.bind("devDeck",["copy",id],"dev_card",id) if g.deck.size()<160 else Callable(),acts,"upgrade").face_height=44
	harbor_action("复制 +4",table.command.bind("devDeck",["batch_copy",id,4],"dev_card",id) if g.deck.size()+4<=160 else Callable(),acts,"upgrade").face_height=44
	if g.status=="play":
		var in_h=id in g.hand
		harbor_action("移回牌堆" if in_h else "调入手牌",table.command.bind("devDeck",["hand",id],"dev_card",id) if (not in_h or (g.hand.size()>1 and not g.stack.is_empty())) else Callable(),acts,"plain").face_height=44
	harbor_action("移除",table.command.bind("devDeck",["remove",id],"dev_deck") if g.deck.size()>5 else Callable(),acts,"danger").face_height=44
	section_head("花色")
	var srow=harbor_line(list,6)
	for s in 4:
		var sb=harbor_action(m.suitsCN[s],table.command.bind("devDeck",["suit",id,s],"dev_card",id),srow,"sail" if int(card.s)==s else "plain")
		sb.face_height=42
		sb.font_size=16
		sb.custom_minimum_size=Vector2(60,54)
	section_head("点数")
	var rgrid=GridContainer.new()
	rgrid.columns=7
	rgrid.add_theme_constant_override("h_separation",5)
	rgrid.add_theme_constant_override("v_separation",5)
	rgrid.mouse_filter=MOUSE_FILTER_PASS
	list.add_child(rgrid)
	for r in range(14,1,-1):
		var rname={14:"A",13:"K",12:"Q",11:"J"}.get(r,str(r))
		var rb=harbor_action(rname,table.command.bind("devDeck",["rank",id,r],"dev_card",id),rgrid,"sail" if int(card.r)==r else "plain")
		rb.face_height=38
		rb.font_size=16
		rb.custom_minimum_size=Vector2(44,48)
	section_head("单牌加成")
	var fgrid=GridContainer.new()
	fgrid.columns=2
	fgrid.add_theme_constant_override("h_separation",8)
	fgrid.add_theme_constant_override("v_separation",6)
	fgrid.mouse_filter=MOUSE_FILTER_PASS
	list.add_child(fgrid)
	for f in m.foils.size():
		var fb=harbor_action(m.foils[f][0],table.command.bind("devDeck",["foil",id,f],"dev_card",id),fgrid,"sail" if f_idx==f else "plain")
		fb.face_height=40
		fb.font_size=16
		fb.custom_minimum_size=Vector2(75,50)
	section_head("强化")
	var tgrid=GridContainer.new()
	tgrid.columns=2
	tgrid.add_theme_constant_override("h_separation",8)
	tgrid.add_theme_constant_override("v_separation",6)
	tgrid.mouse_filter=MOUSE_FILTER_PASS
	list.add_child(tgrid)
	for t in m.tempers.size():
		var tb=harbor_action(m.tempers[t][0],table.command.bind("devDeck",["temper",id,t],"dev_card",id),tgrid,"sail" if t_idx==t else "plain")
		tb.face_height=40
		tb.font_size=16
		tb.custom_minimum_size=Vector2(75,50)
	section_head("印记")
	var mgrid=GridContainer.new()
	mgrid.columns=2
	mgrid.add_theme_constant_override("h_separation",8)
	mgrid.add_theme_constant_override("v_separation",6)
	mgrid.mouse_filter=MOUSE_FILTER_PASS
	list.add_child(mgrid)
	for mk in m.marks.size():
		var mb=harbor_action(m.marks[mk][0],table.command.bind("devDeck",["mark",id,mk],"dev_card",id),mgrid,"sail" if m_idx==mk else "plain")
		mb.face_height=40
		mb.font_size=16
		mb.custom_minimum_size=Vector2(75,50)

func dev_add_page():
	var suit=int(arg) if arg!=null else 0
	back_key="dev_deck"
	back_arg=null
	frame("添加新牌","牌库 %d 张   ·   点牌立即加入"%g.deck.size())
	var srow=harbor_line(list,6)
	for s in 4:
		var sb=harbor_action(m.suitsCN[s],open.bind("dev_add",s),srow,"sail" if suit==s else "plain")
		sb.face_height=42
		sb.font_size=16
		sb.custom_minimum_size=Vector2(60,54)
	var grid=yard_grid()
	grid.name="DevAddGrid"
	for r in range(14,1,-1):
		var sample={"id":-1,"r":r,"s":suit,"foil":0}
		yard_view(sample,grid,table.command.bind("devDeck",["add",r,suit],"dev_add",suit) if g.deck.size()<160 else Callable())

func yard_deck():
	back_key="services"
	frame("船坞改造","余 %d 次   ·   %d 金币"%[maxi(0,int(state.shop.repairs-g.repairs)),g.coins])
	if table.rules.dev() and not state.practice:
		harbor_action("自由调牌",open.bind("dev_deck"),list,"upgrade","knot").face_height=46
	var offer=card_offer()
	if offer:
		var banner=harbor_panel(list,Color("162e3a"),Color("c9a25c"),3,10)
		txt("本港特惠：给无加成的牌添加「%s」（%d 金币），不占改造次数。"%[m.foils[int(offer.k)][0],offer.price],16,BRASS,banner)
	else:
		txt("点一张牌查看三栏词条与改造，确认前不扣金币。",16,PALE)
	section_head("打捞新牌","4 金币")
	var rescued=yard_grid()
	rescued.name="YardRescue"
	for i in state.shop.rescue.size():
		yard_view(state.shop.rescue[i],rescued,open.bind("yard_confirm",["rescue",i]))
	for suit in 4:
		var group=g.deck.filter(func(c):return int(c.s)==suit)
		if group.is_empty():continue
		var band=harbor_line(list,8)
		var pip=TextureRect.new()
		pip.texture=table.suit_texture(suit)
		pip.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
		pip.custom_minimum_size=Vector2(20,20)
		pip.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pip.modulate=Color("ff8582") if suit in [1,3] else table.LIGHT
		pip.mouse_filter=MOUSE_FILTER_IGNORE
		band.add_child(pip)
		var suit_title=txt("%s  %d 张"%[m.suitsCN[suit],group.size()],20,table.CREAM,band)
		suit_title.autowrap_mode=TextServer.AUTOWRAP_OFF
		var grid=yard_grid()
		grid.name="YardSuit%d"%suit
		group.sort_custom(func(a,b):return int(a.id)<int(b.id) if a.r==b.r else a.r>b.r)
		for card in group:yard_view(card,grid,yard_pick.bind(int(card.id)),int(card.id)==yard_selected)

func yard_comparison(change,op):
	var rail=harbor_line(list,14)
	rail.alignment=BoxContainer.ALIGNMENT_CENTER
	if op=="copy":
		var src_col=harbor_stack(rail,4)
		src_col.size_flags_horizontal=SIZE_SHRINK_CENTER
		src_col.custom_minimum_size.x=110
		txt("原牌",17,table.LIGHT,src_col).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		yard_view(change.before,src_col)
		var mid=CenterContainer.new()
		mid.mouse_filter=MOUSE_FILTER_IGNORE
		mid.custom_minimum_size=Vector2(44,118)
		rail.add_child(mid)
		var mstack=harbor_stack(mid,2)
		fixed_label(mstack,"+1",20,BRASS).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		harbor_icon("arrow",mstack,24,BRASS).size_flags_horizontal=SIZE_SHRINK_CENTER
		var dst_col=harbor_stack(rail,4)
		dst_col.size_flags_horizontal=SIZE_SHRINK_CENTER
		dst_col.custom_minimum_size.x=136
		txt("牌库新增副本",17,table.MINT,dst_col).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		var stack_holder=Control.new()
		stack_holder.custom_minimum_size=Vector2(114,128)
		stack_holder.mouse_filter=MOUSE_FILTER_IGNORE
		dst_col.add_child(stack_holder)
		var back_card=YardCard.new()
		back_card.table=table
		back_card.card=change.before
		back_card.position=Vector2(0,0)
		back_card.size=Vector2(78,118)
		back_card.mouse_filter=MOUSE_FILTER_IGNORE
		stack_holder.add_child(back_card)
		var front_card=YardCard.new()
		front_card.table=table
		front_card.card=change.after
		front_card.chosen=true
		front_card.position=Vector2(28,10)
		front_card.size=Vector2(78,118)
		front_card.mouse_filter=MOUSE_FILTER_IGNORE
		stack_holder.add_child(front_card)
		var badge=harbor_panel(stack_holder,Color("113335ee"),table.MINT,0,2)
		badge.position=Vector2(66,0)
		badge.mouse_filter=MOUSE_FILTER_IGNORE
		fixed_label(badge,"+1",14,table.MINT)
		return
	var entries=[["改造前" if op!="rescue" else "打捞牌",change.before],["改造后",change.after]]
	for idx in 2:
		if idx==1:
			var arrow_wrap=CenterContainer.new()
			arrow_wrap.mouse_filter=MOUSE_FILTER_IGNORE
			arrow_wrap.custom_minimum_size=Vector2(30,118)
			rail.add_child(arrow_wrap)
			harbor_icon("arrow",arrow_wrap,26,BRASS)
		var item=entries[idx]
		var view=harbor_stack(rail,4)
		view.size_flags_horizontal=SIZE_SHRINK_CENTER
		view.custom_minimum_size.x=110
		txt(item[0],17,table.LIGHT if idx==0 else table.MINT,view).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
		if item[1] is Dictionary:yard_view(item[1],view)
		else:
			var blank=txt("从牌库移除",17,Color("ffad85"),view)
			blank.custom_minimum_size.y=118
			blank.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
			blank.vertical_alignment=VERTICAL_ALIGNMENT_CENTER

func exchange_confirm_page():
	var slot=int(arg.slot)
	var idx=int(arg.index)
	var offer_k=str(arg.offer_k)
	var option=arg.option
	var offer=g.stock[slot]
	back_key="exchange"
	back_arg=slot
	frame("确认卖出并换装",m.relics[offer_k][0]+"   ·   换后余 %d 金币"%option.balance)
	var old_card=harbor_panel(list,Color("24161a"),Color("b86762"),3,12)
	var oline=harbor_line(old_card,12)
	harbor_icon(option.old,oline,56,Color.WHITE,true)
	var oinfo=harbor_stack(oline,3)
	txt("将卖出："+m.relics[option.old][0],19,Color("ffc8bd"),oinfo)
	txt("售回 +%d 金币（计入出售次数）"%option.sale,15,BRASS,oinfo)
	if option.finish:
		txt("提示：原「%s」镀层将消失"%m.foils[int(option.finish)][0],15,Color("ff9e8e"),oinfo)
	if option.ok and option.tide<g.tide:
		txt("提示：潮能上限变化，当前潮能将降至 %d"%option.tide,15,Color("ffba94"),oinfo)
	var arrow_c=CenterContainer.new()
	arrow_c.mouse_filter=MOUSE_FILTER_IGNORE
	arrow_c.custom_minimum_size.y=26
	list.add_child(arrow_c)
	harbor_icon("arrow",arrow_c,22,BRASS)
	var new_card=harbor_panel(list,Color("102a38"),table.MINT,3,12)
	var nline=harbor_line(new_card,12)
	harbor_icon(offer_k,nline,56,Color.WHITE,true)
	var ninfo=harbor_stack(nline,3)
	txt("将买入："+m.relics[offer_k][0],19,table.MINT,ninfo)
	txt(m.relics[offer_k][2],15,IVORY,ninfo)
	if offer:txt("花费 %d 金币   ·   放在末位"%int(offer.price),15,BRASS,ninfo)
	var bal_box=harbor_panel(list,Color("0d2230"),LINE,0,10)
	txt("当前 %d 金币  ›  换后 %d 金币"%[g.coins,option.balance],17,BRASS if option.balance>=0 else Color("ff9e8e"),bal_box)
	harbor_action("返回",back,footer,"plain")
	var confirm_b=harbor_action("确认卖出并换装",table.command.bind("exchange",[slot,idx,offer_k,option.old],"supplies") if option.ok else Callable(),footer,"danger")
	confirm_b.face_width=232

func yard_apply(args):
	var previous=yard_selected
	yard_selected=-1
	var offer=args[0]=="offer"
	if not table.command("buy" if offer else "yard",[args[2],args[1]] if offer else args,"yard"):yard_selected=previous

func harbor():
	var shop=state.shop
	match current:
		"supplies":supplies()
		"routes":
			if not shop.nextStorm.is_empty():
				var warning=harbor_stack(margin(list,10,10,32,28),6)
				fixed_label(warning,"前方风暴   ·   "+shop.nextStorm[1],23,BRASS)
				txt("避风港已免疫" if "harbor" in g.items else shop.nextStorm[2],19,PALE,warning)
			strip(list,1,LINE)
			route_option(0,"安全航线","正常奖励","sail",Color("91decc"))
			route_option(1,"险道","目标 +40%，过关多赚 7 金币","wave",Color("ffba94"))
			if int(g.leg)%3==0:
				var extra="，信鸽加送航令与升级" if 4 in g.licenses else ""
				route_option(2,"捷径","直达风暴，+4 金币、+4 潮能"+extra,"compass",BRASS)
		"exchange":
			back_key="supplies"
			var offer=g.stock[arg]
			frame("换装比较",m.relics[offer.k][0]+"    ·    %d 金币"%offer.price)
			txt("点选一件已装船具进入换装确认，确认前不会卖出或扣款。",16,Color("d1e2e7"))
			var comparison=table.rules.request("exchangePreview",[arg])
			if comparison.has("error"):
				var ebox=harbor_panel(list,Color("2e191e"),Color("e5968b"),0,12)
				txt(comparison.error,16,Color("ffd0c4"),ebox)
				return
			for i in comparison.exchange.size():
				var option=comparison.exchange[i]
				var detail="售回 %d 金币   ·   "%option.sale
				detail+="点此确认卖出并换装（余 %d 金币）"%option.balance if option.balance>=0 else "差 %d 金币"%abs(option.balance)
				if option.finish:detail+="\n失去 "+m.foils[int(option.finish)][0]+" 镀层"
				if option.ok and option.tide<g.tide:detail+="   ·   潮能降至 %d"%option.tide
				gear_row(option.old,m.relics[option.old][0]+"   ·   "+detail+"\n"+m.relics[option.old][2],
					open.bind("exchange_confirm",{"slot":arg,"index":i,"offer_k":offer.k,"option":option}) if option.ok else Callable())
		"exchange_confirm":
			exchange_confirm_page()
		"services":
			frame("港口商店",state.port+"   ·   %d 金币   ·   船具 %d / %d"%[g.coins,g.items.size(),state.slots])
			var workshop=harbor_line(list,6)
			workshop.custom_minimum_size.y=111
			var info=harbor_stack(workshop,3)
			info.size_flags_vertical=SIZE_SHRINK_CENTER
			fixed_label(info,"船坞改造",23,IVORY)
			fixed_label(info,"本港还可改造 %d 次"%maxi(0,int(shop.repairs-g.repairs)),18,PALE)
			var offer=card_offer()
			if offer:fixed_label(info,"单牌加成  ·  %s %d 金币，不占次数"%[m.foils[int(offer.k)][0],offer.price],16,BRASS)
			var yard=harbor_action("改牌",open.bind("yard"),workshop,"upgrade","knot")
			yard.custom_minimum_size.x=122
			yard.size_flags_horizontal=SIZE_SHRINK_END
			yard.font_size=19
			if not shop.stockGroups.lesson.is_empty():
				harbor_section("牌型升级","当前   ›   升级后")
				stock_rows("lesson","services")
			if not g.pack:
				harbor_section("自选课程","每港一次")
				for i in m.hands.size():lesson_row(i,4,"supply",["lesson",i],"services")
			else:txt("本港已研习自选课程。")
			harbor_section("船体与航行许可")
			if g.rig<m.rigging.size() and g.leg>=2:
				var r=m.rigging[int(g.rig)]
				upgrade_card(r[0],r[2],"sail",int(r[1]),table.command.bind("refitShip",[],"services") if g.coins>=r[1] else Callable())
			elif g.leg<2:txt("抵达第 3 段后可改装船体。")
			for i in m.licenses.size():
				var license=m.licenses[i]
				if i in g.licenses:
					var got=harbor_panel(list,Color("102a31"),Color("3e7a6d"),3,11)
					var gline=harbor_line(got,12)
					harbor_icon("compass",gline,30,table.MINT)
					var ginfo=harbor_stack(gline,2)
					fixed_label(ginfo,license[0],19,IVORY)
					txt(license[2],15,Color("b6cfd6"),ginfo)
					fixed_label(gline,"已获得",15,table.MINT)
				else:upgrade_card(license[0],license[2],"compass",int(license[1]),table.command.bind("license",[i],"services") if g.coins>=license[1] else Callable())
		"event":
			var event=m.events[int(shop.event)]
			frame(event[0])
			var desc_box=harbor_panel(list,Color("0f2839"),Color("2f5569"),0,12)
			txt(event[1],17,IVORY,desc_box)
			if shop.event==0:
				if g.items.is_empty():
					var empty_box=harbor_panel(list,Color("2e191e"),Color("e5968b"),0,12)
					txt("当前未装备船具，无法交出交换，可点下方返回港口。",16,Color("ffd0c4"),empty_box)
				else:
					for i in g.items.size():
						var eb=harbor_action("交出   "+m.relics[g.items[i]][0],table.command.bind("encounter",[i]),list,"plain")
						eb.face_height=46
			elif shop.event==2:
				for i in 4:
					var sb=harbor_action(m.suitsCN[i],table.command.bind("encounter",[i]),list,"plain")
					sb.face_height=46
			elif shop.event==3:
				var st_box=harbor_panel(list,Color("0d2230"),LINE,0,10)
				txt("当前金币 %d   ·   当前潮能 %d / %d"%[g.coins,g.tide,state.cap],16,BRASS,st_box)
				var blocked_reason=""
				if g.coins<2:blocked_reason="金币不足（需 2 金币，当前 %d 金币）"%g.coins
				elif g.tide>=int(state.cap):blocked_reason="潮能已满（%d / %d），无需再换，请直接返回或驶入险道"%[g.tide,state.cap]
				if blocked_reason!="":
					var rbox=harbor_panel(list,Color("2e191e"),Color("e5968b"),0,10)
					txt(blocked_reason,16,Color("ffd0c4"),rbox)
				var accept_label="接受奇遇"
				if g.coins<2:accept_label="金币不足（需 2）"
				elif g.tide>=int(state.cap):accept_label="潮能已满 %d/%d"%[g.tide,state.cap]
				var ab=harbor_action(accept_label,table.command.bind("encounter",[0]) if blocked_reason=="" else Callable(),list,"sail")
				ab.face_height=50
				var rb=harbor_action("驶入险道",table.command.bind("next",["risk"]),list,"danger")
				rb.face_height=46
			else:
				var ob=harbor_action("接受奇遇",table.command.bind("encounter",[0]),list,"sail")
				ob.face_height=50
		"yard":yard_deck()
		"alter":
			var card=g.deck[arg]
			frame("改造这张牌",card_name(card)+"   ·   余 %d 次   ·   %d 金币"%[maxi(0,int(shop.repairs-g.repairs)),g.coins])
			back_key="yard"
			var offer=card_offer() if not card.foil else null
			var preview_box=harbor_panel(list,Color("0f2839"),Color("2f5266"),0,9)
			var preview=harbor_line(preview_box,14)
			yard_view(card,preview,Callable(),true)
			var summary=harbor_stack(preview,3)
			summary.size_flags_vertical=SIZE_SHRINK_CENTER
			fixed_label(summary,"三栏词条（可同时保留）",15,BRASS)
			var f_idx=int(card.foil)
			var t_idx=int(card.get("temper",0))
			var m_idx=int(card.get("mark",0))
			fixed_label(summary,"加成："+(m.foils[f_idx][0] if f_idx else "无"),15,Color("ffe7a8") if f_idx else PALE)
			fixed_label(summary,"强化："+(m.tempers[t_idx][0] if t_idx else "无"),15,table.MINT if t_idx else PALE)
			fixed_label(summary,"印记："+(m.marks[m_idx][0] if m_idx else "无"),15,Color("e5beff") if m_idx else PALE)
			section_head("词条改造","互不覆盖")
			for op in ["enchant","temper","mark"]:
				var fee=shop.yardCosts[op]
				var special=op=="enchant" and offer!=null
				if special:fee=offer.price
				var allowed=special or g.repairs<shop.repairs
				var can_buy=allowed and g.coins>=fee
				var cb=open.bind("repair",[op,arg]) if can_buy else Callable()
				var cur_text="无"
				if op=="enchant" and f_idx:cur_text=m.foils[f_idx][0]
				elif op=="temper" and t_idx:cur_text=m.tempers[t_idx][0]
				elif op=="mark" and m_idx:cur_text=m.marks[m_idx][0]
				var sub_text=("当前 "+cur_text+" · 特惠免次数") if special else ("当前 "+cur_text+(" · 占 1 次" if allowed else " · 次数用完"))
				var panel=harbor_panel(list,Color("162e3a") if special else Color("0f2839"),Color("c9a25c") if special else Color("28485c"),3 if special else 0,7)
				var line=harbor_line(panel,10)
				var info=harbor_stack(line,1)
				info.size_flags_vertical=SIZE_SHRINK_CENTER
				fixed_label(info,YARD_NAMES[op],18,BRASS if special else IVORY)
				txt(sub_text,14,table.MINT if special else PALE,info)
				var btn=price_button(line,cb,"选择" if allowed else "已用完",fee,YARD_NAMES[op],"upgrade")
				btn.custom_minimum_size=Vector2(btn.custom_minimum_size.x,56)
				btn.face_height=40
			section_head("牌面与牌库","牌库 %d 张（24～80）"%g.deck.size())
			var grid_ops=GridContainer.new()
			grid_ops.columns=2
			grid_ops.add_theme_constant_override("h_separation",10)
			grid_ops.add_theme_constant_override("v_separation",8)
			grid_ops.mouse_filter=MOUSE_FILTER_PASS
			list.add_child(grid_ops)
			for op in ["rank","dye","copy","remove"]:
				var fee=shop.yardCosts[op]
				var used_up=fee==null
				var at_min=op=="remove" and g.deck.size()<=24
				var at_max=op=="copy" and g.deck.size()>=80
				var allowed=not used_up and not at_min and not at_max and g.repairs<shop.repairs
				var can_buy=allowed and g.coins>=fee
				var cb=open.bind("yard_confirm" if op in ["remove","copy"] else "repair",[op,arg]) if can_buy else Callable()
				var cap=YARD_NAMES[op]
				if used_up:cap+=" · 已用"
				elif at_min:cap+=" · 24张下限"
				elif at_max:cap+=" · 80张上限"
				elif g.repairs>=shop.repairs:cap+=" · 无次数"
				var b=harbor_action(cap,cb,grid_ops,"danger" if op=="remove" else "plain")
				if fee!=null and allowed:b.amount=str(int(fee))
				b.face_height=46
				b.font_size=16
				b.custom_minimum_size=Vector2(75,58)
		"repair":
			var op=arg[0]
			var id=arg[1]
			var card=g.deck[id]
			frame(YARD_NAMES[op],card_name(card)+"   ·   选择后先对比变化，确认才扣金币")
			back_key="alter"
			back_arg=id
			if op=="enchant":
				card_options(card)
				return
			if op in ["rank","dye"]:
				var cur_box=harbor_panel(list,Color("0f2839"),Color("28485c"),0,10)
				var cline=harbor_line(cur_box,14)
				yard_view(card,cline,Callable(),true)
				var cinfo=harbor_stack(cline,4)
				cinfo.size_flags_vertical=SIZE_SHRINK_CENTER
				fixed_label(cinfo,"当前牌面",16,BRASS)
				fixed_label(cinfo,card_name(card),21,IVORY)
				fixed_label(cinfo,"花费 %d 金币 · 占 1 次改造"%shop.yardCosts[op],15,PALE)
				section_head("选择目标牌面")
				var field="r" if op=="rank" else "s"
				var choices=yard_grid()
				for i in (range(14,1,-1) if op=="rank" else range(4)):
					if i==int(card[field]):continue
					var other=card.duplicate()
					other[field]=i
					yard_view(other,choices,open.bind("yard_confirm",[op,id,i]))
			else:
				var data=m.tempers if op=="temper" else m.marks
				var fee=int(shop.yardCosts[op])
				for i in data.size():
					if i==int(card.get(op,0)):continue
					var sample=card.duplicate()
					sample[op]=i
					var line=harbor_line(list,12)
					var cb=open.bind("yard_confirm",[op,id,i])
					yard_view(sample,line,cb)
					var content=harbor_stack(line,3)
					content.size_flags_vertical=SIZE_SHRINK_CENTER
					fixed_label(content,data[i][0],21,IVORY)
					txt(data[i][1],16,table.LIGHT,content)
					price_button(line,cb,"选择",fee,data[i][0],"upgrade")
					strip(list,1,LINE)
		"yard_confirm":
			var op=arg[0]
			back_key="yard" if op=="rescue" else ("alter" if op in ["remove","copy"] else "repair")
			back_arg=null if op=="rescue" else (arg[1] if op in ["remove","copy"] else [op,arg[1]])
			if op=="offer":back_arg=["enchant",arg[1]]
			frame("确认移除" if op=="remove" else "确认改造")
			var result=table.rules.request("yardPreview",arg)
			if result.has("error"):
				var ebox=harbor_panel(list,Color("2e191e"),Color("e5968b"),3,12)
				var err_stack=harbor_stack(ebox,4)
				fixed_label(err_stack,"无法完成此改造",19,Color("ffd0c4"))
				txt(result.error,16,IVORY,err_stack)
				var cur_box=harbor_panel(list,Color("0f2839"),LINE,0,10)
				txt("当前金币：%d   ·   牌库：%d 张（24～80）   ·   余 %d 次改造"%[g.coins,g.deck.size(),maxi(0,int(shop.repairs-g.repairs))],15,BRASS,cur_box)
				return
			var change=result.yard
			var heading_text=card_name(change.before)
			if op=="remove":heading_text="移除   "+heading_text
			elif op=="copy":heading_text="复刻   "+heading_text
			elif op=="rescue":heading_text="打捞   "+heading_text
			else:heading_text+="  到  "+card_name(change.after)
			heading(heading_text)
			yard_comparison(change,op)
			if op in ["copy","rescue","remove"] and change.has("deckBefore"):
				var ddelta=int(change.deckAfter)-int(change.deckBefore)
				var dsign=("+%d"%ddelta) if ddelta>0 else str(ddelta)
				txt("牌库数量：%d 张  ›  %d 张（%s）"%[change.deckBefore,change.deckAfter,dsign],17,table.MINT if ddelta>0 else Color("ffba94"))
			if op in ["enchant","offer"]:
				txt(card_effect(change.after.foil),20,table.MINT)
				if op=="offer":txt("本港特惠 · 不占改造次数。",17,BRASS)
			if op=="dye":
				for i in 4:
					if change.suitsBefore[i]!=change.suitsAfter[i]:
						txt("%s   %d 张  到  %d 张"%[m.suitsCN[i],change.suitsBefore[i],change.suitsAfter[i]])
			txt("花费 %d 金币   ·   确认后剩余 %d 金币"%[change.fee,change.coins],16,IVORY)
			txt("本局永久生效   ·   本港还剩 %d 次改造"%change.remaining,16,Color("d1e2e7"))
			var finish=harbor_action("确认移除" if op=="remove" else "确认改造",yard_apply.bind(arg),list,"danger" if op=="remove" else "upgrade")
			finish.amount=str(change.fee)
			finish.face_width=240
