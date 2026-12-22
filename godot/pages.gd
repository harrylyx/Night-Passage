extends Control

var table
var title
var sub
const HARBOR_SCROLL = ["store","services","crate","inspect_stock","buy","yard","alter","repair","yard_confirm","exchange","event","routes","tools","gear"]
var harbor_tab="store"
var crate_key=""
var crate_revealed=0
var shelf_offset=0
var web_cancel_callback
var list
var footer
var current = ""
var arg
var container
var scroll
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
var replay_button: Button
var replay_index = 0
var lab_query = ""
var lab_results: VBoxContainer
var lab_slots_label: Label

func _ready():
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	hide()
	if OS.has_feature("web"):
		# Godot Web translates touchcancel to touchend, so cancel any armed port
		# button before the engine receives that synthetic release.
		var canvas=JavaScriptBridge.get_interface("document").getElementById("canvas")
		if canvas:
			web_cancel_callback=JavaScriptBridge.create_callback(_web_touch_canceled)
			canvas.addEventListener("touchcancel",web_cancel_callback,true)

func _web_touch_canceled(_args):
	cancel_port_press()

func _input(event):
	if event is InputEventMouseButton and event.is_canceled():cancel_port_press()

func cancel_port_press():
	if visible and current in HARBOR_SCROLL and is_instance_valid(container):
		container.propagate_notification(NOTIFICATION_SCROLL_BEGIN)

func close():
	if is_instance_valid(replay_timer):
		replay_timer.stop()
		replay_timer.queue_free()
		replay_timer=null
	replay_context={}
	hide()
	if container:
		container.queue_free()
		container=null
	for child in get_children():child.queue_free()
	table.menu_open=false
	table.last_input=table.time
	current=""

func back():
	if back_key=="":close()
	else:open(back_key,back_arg)

func notice(msg):
	note_token+=1
	var ticket=note_token
	sub.text=msg
	sub.add_theme_color_override("font_color",Color("ffb08d"))
	await get_tree().create_timer(1.65).timeout
	if ticket==note_token and visible:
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
	var edge=Color("b28d59") if special else Color("2c4b5a")
	var bg=Color("44301d") if special else Color("102b3a")
	b.add_theme_stylebox_override("normal",style(bg,edge,14))
	b.add_theme_stylebox_override("hover",style(bg.lightened(.08),Color("bb9b6b"),14))
	b.add_theme_stylebox_override("pressed",style(bg.darkened(.18),Color("82b2af"),14))
	b.add_theme_stylebox_override("disabled",style(Color("0b2030"),Color("18384e"),14))
	b.add_theme_color_override("font_color",table.CREAM)
	b.add_theme_color_override("font_hover_color",table.GOLD)
	b.add_theme_color_override("font_disabled_color",table.LIGHT)
	b.add_theme_font_override("font",table.big if special else table.small)
	b.add_theme_font_size_override("font_size",18 if special else 17)
	b.custom_minimum_size.y=49
	b.size_flags_horizontal=SIZE_EXPAND_FILL
	b.alignment=HORIZONTAL_ALIGNMENT_CENTER if special or where else HORIZONTAL_ALIGNMENT_LEFT
	b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	b.text=s
	var parent=where if where else list
	parent.add_child(b)
	if cb.is_valid():b.pressed.connect(cb)
	else:b.disabled=true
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

func open(key,value=null):
	if key in ["lab","demos","dev_home"] and not table.rules.dev():return
	var prev=current
	if key=="supplies":key="store"
	if key in ["store","services"]:harbor_tab=key
	if prev=="store" and is_instance_valid(scroll):
		shelf_offset=scroll.scroll_vertical
	var old_offset=scroll.scroll_vertical if current==key and scroll else 0
	close()
	state=table.state
	g=state.g
	m=table.meta
	current=key
	arg=value
	visible=true
	table.menu_open=true
	note_token+=1
	if key in ["store","services","routes"]:
		port_page(key)
		if prev in ["inspect_stock","crate","tools","gear","settings","event","routes"] and key=="store" and is_instance_valid(scroll) and key!=prev:
			old_offset=shelf_offset
		if old_offset:scroll.set_deferred("scroll_vertical",old_offset)
		return
	var dark=ColorRect.new()
	dark.color=Color("06141f") if g.status=="store" else Color("020d1cb8")
	add_child(dark)
	dark.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	container=PanelContainer.new()
	container.position=Vector2(23,62)
	container.size=Vector2(494,836)
	container.add_theme_stylebox_override("panel",style(Color("081d32"),table.GOLD,19))
	add_child(container)
	var col=VBoxContainer.new()
	col.add_theme_constant_override("separation",10)
	container.add_child(col)
	var top=harbor_line(col,8)
	title=txt("",27,table.GOLD,top)
	title.size_flags_horizontal=SIZE_EXPAND_FILL
	sub=txt("",18,table.LIGHT,col)
	scroll=ScrollContainer.new()
	quiet_scroll()
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	if key in HARBOR_SCROLL:scroll.scroll_deadzone=12
	scroll.size_flags_vertical=SIZE_EXPAND_FILL
	col.add_child(scroll)
	list=VBoxContainer.new()
	list.add_theme_constant_override("separation",9)
	list.size_flags_horizontal=SIZE_EXPAND_FILL
	if key in HARBOR_SCROLL:list.mouse_filter=MOUSE_FILTER_PASS
	scroll.add_child(list)
	footer=HBoxContainer.new()
	footer.add_theme_constant_override("separation",9)
	col.add_child(footer)
	back_key=harbor_tab if g.status=="store" else ("" if g.status=="play" else "end")
	back_arg=null
	match key:
		"end":settle()
		"inspect_stock":inspect_stock()
		"crate":crate_panel(value)
		"settings":settings()
		"dev_home":
			frame("开发工具","开发者版   ·   与正式版存档独立")
			go("全船具试装   ·   0 金币","lab",null,true)
			go("计分演示   ·   固定牌局，不保存","demos")
		"lab": equipment_lab()
		"demos": score_demos()
		"fleet","confirm":voyage()
		"hands","journal","deck","map","breakdown","review","tide","scroll","credits":guide()
		"gear","tools","atlas":equipment()
		"buy","yard","alter","repair","yard_confirm","exchange","event":harbor()
	if key in HARBOR_SCROLL:harbor_drag_buttons(list)
	if key not in ["end","store","services","inspect_stock"]:
		if key in ["buy","crate","yard","alter","repair","yard_confirm","exchange","event","routes"]:
			var go_back=harbor_action("返回",back,footer)
			go_back.face_width=188
		else:
			row("返回牌桌" if back_key=="" else "返回",back,false,footer)
	if key not in ["settings","confirm","fleet","store","services","crate","inspect_stock"]:
		if key in ["store","buy","services","supplies","yard","alter","repair","yard_confirm","exchange","event","routes"]:
			var utility=harbor_action("设置",open.bind("settings"),footer)
			utility.size_flags_horizontal=SIZE_SHRINK_END
			utility.custom_minimum_size.x=90
			utility.font_size=19
		else:
			row("航行设置",open.bind("settings"),false,footer)
	if key=="settings" and state.practice:
		row("退出演示",table.start_session.bind(false),true,footer)
	if prev=="" and not table.prefs.calm:
		var y=container.position.y
		container.position.y+=16
		container.create_tween().tween_property(container,"position:y",y,.19).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	if old_offset:scroll.set_deferred("scroll_vertical",old_offset)

func settings():
	frame("航行设置",m.ships[int(g.ship)][0]+"   ·   "+m.modes[int(g.mode)][0]+"   ·   "+g.seed)
	if state.practice:
		go("返回计分演示菜单","demos",null,true)
	else:
		go("开启新航程   ·   船只与海况","fleet")
	if table.rules.dev():
		if not state.practice:go("全船具试装   ·   不花金币","lab")
		go("计分演示   ·   不保存","demos")
	if state.last:go("复盘上手    "+state.last.total+" 分","review")
	go("航海战绩与成就","journal")
	go("船具图鉴   ·   %d / %d"%[state.log.seen.size(),m.relics.size()],"atlas")
	for pair in [["sound","游戏音效"],["water","海面环境声"],["fast","快速计分"],["calm","减少动态效果"]]:
		var v=table.prefs[pair[0]]
		act(pair[1]+"    ·    "+("开" if v else "关"),"pref",[pair[0],not v],"settings")
	go("操作与制作信息","credits")
	txt("Godot 4.6.3    /    Night Passage    4.0",14)

func voyage():
	if current=="fleet":
		back_key="settings"
		frame("开启新航程","船只与海况   ·   最远抵达 %d 段"%state.log.furthest)
		if arg==null:
			launch_ship=int(g.ship)
			launch_mode=int(g.mode)
		else:
			launch_ship=arg[0]
			launch_mode=arg[1]
		for i in m.ships.size():
			var s=m.ships[i]
			var locked=s[2]>state.log.furthest
			var line=s[0]+"    "+s[1]+("    %d 段解锁"%s[2] if locked else "")
			if locked:row(line)
			else:go(line,"fleet",[i,launch_mode],i==launch_ship)
		heading("海况")
		for i in [0,3,1,2]:
			go(m.modes[i][0]+"    "+m.modes[i][2],"fleet",[launch_ship,i],i==launch_mode)
		heading("航线种子")
		seed=LineEdit.new()
		seed.max_length=12
		seed.text=g.seed
		seed.custom_minimum_size.y=48
		seed.add_theme_font_size_override("font_size",20)
		list.add_child(seed)
		row("使用此种子出航",custom_seed)
		go("每日挑战  ·  探索号","confirm",["D"+Time.get_date_string_from_system().replace("-",""),0,0,true])
		go("首航教学  ·  葫芦","confirm",["LUNA10",0,0,false])
		row("随机出航",random_seed,true,footer)
	else:
		frame("确认出航",m.ships[int(arg[1])][0]+"   ·   "+m.modes[int(arg[2])][0]+"   ·   "+arg[0])
		back_key="fleet"
		back_arg=[launch_ship,launch_mode]
		txt("新航程会替换当前进度，已获得的成就和船具图鉴将保留。")
		act("确认开启新航程","new",arg,"",true)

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

func guide():
	match current:
		"hands":
			frame("牌型与等级","点数 × 倍率   ·   先选 1～5 张牌，再点出牌")
			txt("参与计分的牌增加点数。J、Q、K 加 10 点，A 加 11 点。航程中可在港口升级牌型。")
			for i in m.hands.size():
				var h=m.hands[i]
				var lv=g.levels[i]
				var base=state.bases[i]
				row("%s   等级 %d     %d × %d\n%s"%[h[0],lv,base[0][0],base[0][1],h[5]])
			go("查看牌库","deck")
		"deck":
			frame("牌库","剩余 %d 张    ·    共 %d 张"%[g.stack.size(),g.deck.size()])
			for s in 4:
				heading(m.suitsCN[s])
				for c in g.deck:
					if c.s==s:
						var loc="手牌" if c.id in g.hand else ("待抽" if c.id in g.stack else "已用")
						txt(card_name(c)+"    ·    "+loc)
		"journal":
			frame("航海战绩","最远 %d 段   ·   单手最高 %s 分"%[state.log.furthest,str(int(table.prefs.best))])
			if state.last:go("上手复盘    "+state.last.total,"review",null,true)
			go("船具图鉴","atlas")
			heading("成就   %d / %d"%[state.log.badges.size(),state.badges.size()])
			for b in state.badges:
				txt(("已获   " if b[2] else "未获   ")+b[0]+"    ·    "+b[1],16,table.GOLD if b[2] else table.LIGHT)
			heading("最近航程")
			for run in state.log.runs:
				txt("%s    ·    %d 段    ·    单手 %d 分"%[run.seed,run.legs,run.best])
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
			txt("牌型起步   %s × %s  到  最终   %s × %s"%[first.left,first.right,final_step.left,final_step.right],19,table.GOLD)
			if current=="breakdown":
				txt("金色勾为计分，蓝色横线只出牌、不计分")
				if p.err:txt(p.err,17,Color("ffb08d"))
			else:
				replay_context=p
				replay_index=0
				replay_label=txt("",20,table.MINT)
				var controls=HBoxContainer.new()
				controls.add_theme_constant_override("separation",8)
				list.add_child(controls)
				row("上一步",replay_move.bind(-1),false,controls)
				replay_button=row("播放",replay_toggle,true,controls)
				row("下一步",replay_move.bind(1),false,controls)
				replay_timer=Timer.new()
				replay_timer.wait_time=.42
				replay_timer.timeout.connect(replay_advance)
				add_child(replay_timer)
				replay_update()
			heading("完整计分步骤")
			for step in p.steps:
				txt(step.name+"   "+step.get("add","")+"     "+step.left+" × "+step.right,17,table.GOLD if step.get("source") else table.LIGHT)
		"tide":
			frame("顺风与破浪","顺风   ·   "+m.suitsCN[int(g.breeze)]+"     潮能 %d / %d"%[g.tide,state.cap])
			txt("每张参与计分的顺风牌通常积 1 格潮能。出牌前点乘风可花 3 格，让本手倍率翻倍。")
			if g.status=="play":act("花 2 格潮能换一次弃牌","navigate",[],"",true)
			heading("蓄浪   %d / 3"%g.wave)
			txt("打出顺子或更高牌型、触发至少三件船具、或一手获得至少 2 格潮能，均可蓄一层浪。蓄满后，下一手自动破浪，倍率 ×%d。"%[3 if g.rig else 2])
			go("查看船具","tools")
		"scroll":
			frame("航令")
			for i in g.scrolls.size():
				var s=m.scrolls[int(g.scrolls[i])]
				act(s[0]+"    "+s[1],"useScroll",[i,table.selection])
		"credits":
			frame("夜航牌局","Godot 4.6.3   ·   Night Passage")
			back_key="settings"
			txt("点牌选中或收回，再点出牌或弃牌。点计分区查看预计加分，点船具可以调整触发顺序。")
			txt("键盘 1～0 选牌，空格出牌或跳过计分，D 弃牌，B 乘风，Esc 返回。")
			txt(FileAccess.get_file_as_string("res://CREDITS.txt"),15)
			txt(Engine.get_license_text(),14)

func replay_update():
	if replay_context.is_empty():return
	var n=replay_context.steps.size()
	var step=replay_context.steps[replay_index]
	replay_label.text="%d / %d   %s %s   %s × %s"%[replay_index+1,n,step.name,step.get("add",""),step.left,step.right]

func replay_move(delta):
	replay_index=clampi(replay_index+delta,0,replay_context.steps.size()-1)
	replay_update()

func replay_advance():
	if replay_index < replay_context.steps.size()-1:replay_move(1)
	if replay_index >= replay_context.steps.size()-1:
		replay_timer.stop()
		replay_button.text="重播"

func replay_toggle():
	if replay_timer.is_stopped():
		if replay_index >= replay_context.steps.size()-1:
			replay_index=0
			replay_update()
		replay_timer.start()
		replay_button.text="暂停"
	else:
		replay_timer.stop()
		replay_button.text="播放"

func equipment():
	if current=="atlas":
		frame("船具图鉴","已发现 %d / %d"%[state.log.seen.size(),m.relics.size()])
		for key in m.relics:
			var desc=m.relics[key]
			gear_row(key,desc[0]+"   ·   "+m.qualities[int(m.quality[key])][0]+("   已发现" if key in state.log.seen else "")+"\n"+desc[2])
	elif current=="tools":
		frame("船具","从左到右触发    ·    %d / %d"%[g.items.size(),state.slots])
		for i in g.items.size():
			var k=g.items[i]
			gear_row(k,m.relics[k][0]+"    "+m.relics[k][2],open.bind("gear",i))
		if not g.items:txt("完成第一段航程后，前往港口购买船具。")
		if table.rules.dev() and not state.practice:go("全船具试装   ·   不花金币","lab",null,true)
		go("查看图鉴","atlas")
		for b in m.builds:
			heading(b.name)
			txt(b.tip)
	else:
		var k=g.items[arg]
		var gear=m.relics[k]
		frame(gear[0],m.qualities[int(m.quality[k])][0]+"    ·    第 %d 位"%(arg+1))
		gear_row(k,gear[2])
		if g.finish.has(k):txt("已镀层    "+m.foils[int(g.finish[k])][0])
		if arg>0:act("向左移一位","shift",[arg,-1],"tools")
		if arg<g.items.size()-1:act("向右移一位","shift",[arg,1],"tools")
		if g.status=="store":
			for f in [1,2,3]:
				act("%s   %s    ·    %d 金币"%[m.foils[f][0],m.foils[f][1],4*f],"polish",[k,f])
			act("出售船具   +%d 金币"%state.resale[arg],"sell",[arg])
		go("所有船具","tools")

func gear_row(k,s,cb=Callable()):
	var b=row(s,cb)
	b.icon=table.svg("item"+k,table.engravings.gears[k])
	b.add_theme_constant_override("icon_max_width",38)
	b.add_theme_constant_override("h_separation",12)
	return b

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
				stamp.texture=table.svg("item"+k,table.engravings.gears[k])
				stamp.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
				stamp.custom_minimum_size=Vector2(58,61)
				gallery.add_child(stamp)
				if win and table.banked:stamp_in(stamp,.095+.038*stamp.get_index())
			var names=[]
			for k in state.last.triggered:names.append(m.relics[k][0])
			txt("船具    "+"  ·  ".join(names))
		go("复盘上手","review")
	if state.unlocked:txt("解锁成就    "+"、".join(state.unlocked),17,table.MINT)
	if state.practice:
		go("选择其他计分演示","demos")
		row("退出演示",table.start_session.bind(false),true,footer)
	if win and not state.practice:
		row("进入港口",table.command.bind("store"),true,footer)
	elif not state.practice:
		row("重新出航",open.bind("fleet"),true,footer)
	go("航海战绩","journal")

# Harbor components share the game's engraved icon language and text hierarchy.
# Buttons keep normal mouse/keyboard actions. Passing native touch-mouse events
# to ScrollContainer lets its scroll-begin notification cancel a pending tap.
func harbor_drag_buttons(node):
	for child in node.get_children():
		if child is BaseButton:
			child.mouse_filter=MOUSE_FILTER_PASS
			child.action_mode=BaseButton.ACTION_MODE_BUTTON_RELEASE
		elif child is Container and child.mouse_filter==MOUSE_FILTER_STOP:
			child.mouse_filter=MOUSE_FILTER_PASS
		harbor_drag_buttons(child)

func harbor_icon_texture(key,ink=Color.WHITE):
	var color=ink.to_html(false)
	var svg='<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24"><path fill="none" stroke="#'+color+'" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" d="'+table.engravings.paths[key]+'"/></svg>'
	return table.svg("harbor-"+key+"-"+color,svg)

func harbor_icon(key, target, side, tint=Color.WHITE, relic=false):
	var art=TextureRect.new()
	art.texture=table.svg("item"+key,table.engravings.gears[key]) if relic else harbor_icon_texture(key,tint)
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
		bar.add_theme_stylebox_override(s,style(Color.TRANSPARENT,Color.TRANSPARENT,2))
	for s in ["grabber","grabber_highlight","grabber_pressed"]:
		var thumb=style(Color("51717d"),Color.TRANSPARENT,0)
		thumb.set_border_width_all(0)
		thumb.set_corner_radius_all(1)
		thumb.set_content_margin_all(1.5)
		bar.add_theme_stylebox_override(s,thumb)

func flat_port():
	var skin=StyleBoxFlat.new()
	skin.bg_color=Color("0a1f2d")
	return skin

func port_page(key):
	var route=key=="routes"
	back_key=harbor_tab
	back_arg=null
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
	var settings_key=harbor_action("",open.bind("settings"),scene,"helm","helm")
	settings_key.position=Vector2(461,0)
	settings_key.accessibility_name="设置"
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
	else:harbor()
	title.text="选择航线" if route else "港口商店"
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
	if action=="换装比较 ›":text="换装"
	var btn=harbor_action(text,cb,parent,verb,"coin")
	btn.amount=str(int(fee))
	btn.font_size=18
	btn.size_flags_horizontal=SIZE_SHRINK_END
	btn.custom_minimum_size.x=122 if fee<10 and text.length()<=3 else 144
	btn.face_height=46
	btn.accessibility_name="%s，%s，%d 金币"%[thing,action,fee]
	return btn

func product_card(name,detail,badge,key,fee,action,cb,tint,relic=false,rim="",kind=""):
	var layout=harbor_line(list,12)
	layout.custom_minimum_size.y=109
	var inspect=Button.new()
	inspect.accessibility_name="查看 "+name+"，"+detail
	inspect.custom_minimum_size.y=96
	inspect.size_flags_horizontal=SIZE_EXPAND_FILL
	inspect.mouse_default_cursor_shape=CURSOR_POINTING_HAND
	inspect.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
	inspect.add_theme_stylebox_override("hover",style(Color("132e3e"),Color.TRANSPARENT,0))
	inspect.add_theme_stylebox_override("pressed",style(Color("081923"),Color.TRANSPARENT,0))
	inspect.add_theme_stylebox_override("focus",style(Color.TRANSPARENT,BRASS,0))
	inspect.pressed.connect(open.bind("inspect_stock",[name,detail,badge,key,fee,action,cb,tint,relic,kind]))
	layout.add_child(inspect)
	var info=harbor_line(inspect,16)
	info.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	info.offset_left=3
	harbor_icon(key,info,62,tint if not relic else Color.WHITE,relic)
	var about=harbor_stack(info,3)
	about.size_flags_vertical=SIZE_SHRINK_CENTER
	var grade=harbor_line(about,12)
	fixed_label(grade,name,23,IVORY)
	if badge:
		var tier=fixed_label(grade,badge,16,tint.lightened(.14))
		tier.size_flags_vertical=SIZE_SHRINK_CENTER
	var summary=detail
	if table.small.get_string_size(detail,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x>258:
		var mark=detail.find("，")
		if mark>0 and table.small.get_string_size(detail.left(mark),HORIZONTAL_ALIGNMENT_LEFT,-1,18).x<=258 and table.small.get_string_size(detail.substr(mark+1),HORIZONTAL_ALIGNMENT_LEFT,-1,18).x<=258:
			summary=detail.left(mark)+"\n"+detail.substr(mark+1)
		elif detail.length()>27:
			summary=detail.left(24)+"…"
	var abstract=txt(summary,18,PALE,about)
	abstract.max_lines_visible=2
	abstract.text_overrun_behavior=TextServer.OVERRUN_NO_TRIMMING
	abstract.clip_text=false
	abstract.add_theme_constant_override("line_spacing",-1)
	price_button(layout,cb,action,fee,name)
	strip(list,1,Color("243f4d"))

func inspect_stock():
	container.position=Vector2(47,258)
	container.size=Vector2(446,444)
	back_key="store"
	var balance=g.coins-arg[4]
	var after="购买后剩 %d 金币"%balance if balance>=0 else "还差 %d 金币"%(-balance)
	if arg[5].begins_with("换装"):after="船具已满，先比较换装"
	frame(arg[0],arg[2]+"    ·    "+str(int(arg[4]))+" 金币")
	title.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	sub.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	var art=harbor_icon(arg[3],list,96,Color.WHITE if arg[8] else arg[7],arg[8])
	art.size_flags_horizontal=SIZE_SHRINK_CENTER
	txt(arg[1],21,IVORY).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	if arg[9]:txt(arg[9],18,PALE).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	strip(list,1,LINE)
	txt("余额 %d    ·    "%g.coins+after,18,BRASS).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	harbor_action("返回",back,footer,"link")
	var buy=harbor_action(arg[5].trim_suffix(" ›"),arg[6],footer,"sail")
	buy.accessibility_name="%s，%s，%d 金币"%[arg[0],arg[5],arg[4]]

func gear_product(k,price,action,cb):
	var tier=int(m.quality[k])
	var tints=[Color("b4c5cb"),Color("81c8e7"),Color("cbadef"),Color("d8bb8d")]
	var r=m.relics[k]
	product_card(r[0],r[2],m.qualities[tier][0],k,price,action,cb,tints[tier],true)

func stock_rows(kind,dest):
	for idx in state.shop.stockGroups[kind]:
		var i=int(idx)
		var item=g.stock[i]
		if kind=="relic":
			var full=g.items.size()>=int(state.slots)
			var action="换装比较 ›" if full else ("购买" if g.coins>=item.price else "金币不足")
			var buy_cb=table.command.bind("buy",[i],dest) if g.coins>=item.price else Callable()
			gear_product(item.k,int(item.price),action,open.bind("exchange",i) if full else buy_cb)
		elif kind=="lesson":
			lesson_row(int(item.k),int(item.price),"buy",[i],dest)
		else:
			var f=m.foils[int(item.k)]
			product_card(f[0],f[1],"牌面镀层","deck",int(item.price),"选牌" if g.coins>=item.price else "金币不足",open.bind("buy",i) if g.coins>=item.price else Callable(),Color("a9c5f0"))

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
	option.add_theme_stylebox_override("focus",style(Color.TRANSPARENT,BRASS,0))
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

func lesson_row(i,fee,op,args,dest):
	var base=state.bases[i]
	upgrade_card(m.hands[i][0],"牌型  ·  等级 %d"%g.levels[i],"deck",fee,
		table.command.bind(op,args,dest) if g.coins>=fee else Callable(),"金币不足",base)

func harbor_category(name,description,key,relic=false):
	var banner=margin(list,0,0,20,12)
	var line=harbor_line(banner,9)
	harbor_icon(key,line,35,table.GOLD if relic else Color("9cc3b6"),relic)
	var title_label=txt(name,23,table.GOLD if relic else table.MINT,line)
	title_label.size_flags_horizontal=SIZE_EXPAND_FILL
	title_label.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	var note=txt(description,17,table.LIGHT,line)
	note.autowrap_mode=TextServer.AUTOWRAP_OFF
	note.vertical_alignment=VERTICAL_ALIGNMENT_CENTER

func supplies():
	var shop=state.shop
	frame("港口商店",state.port+"   ·   %d 金币   ·   船具 %d / %d"%[g.coins,g.items.size(),state.slots])
	var shelf=harbor_section("船具  ·  %d 件在售"%shop.stockGroups.relic.size())
	var reroll=harbor_action("刷新  %d 金币"%shop.refresh,table.command.bind("reroll",[],"supplies") if g.coins>=shop.refresh else Callable(),shelf,"link","refresh")
	reroll.size_flags_horizontal=SIZE_SHRINK_END
	reroll.custom_minimum_size.x=141
	reroll.font_size=17
	stock_rows("relic","supplies")
	if shop.stockGroups.relic.is_empty():txt("船具暂时售罄，可刷新货架。")
	if g.ship==2 and int(g.leg)%3==2 and not g.bonus:act("领取海盗补给","supply",["bonus",0],"supplies")
	harbor_category("远洋箱","三选一", "chest",true)
	if not g.crate:
		var sealed=harbor_action("查看远洋箱  ·  打开不花金币",open.bind("crate"),list)
		sealed.art=table.svg("itemchest",table.engravings.gears.chest)
		sealed.font_size=18
	else:txt("本港已选购远洋箱。")
	if not shop.stockGroups.foil.is_empty():
		harbor_section("牌面镀层")
		stock_rows("foil","supplies")
	if not g.scrollBought:
		harbor_category("航令","任选一份","note")
		for i in m.scrolls.size():
			product_card(m.scrolls[i][0],m.scrolls[i][1],"航令","note",3,"购买" if g.coins>=3 else "金币不足",table.command.bind("supply",["scroll",i],"supplies") if g.coins>=3 else Callable(),Color("99d4ba"),false,"254035","每港可购买一份航令。")
	else:txt("本港已购买航令。")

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
			var panel=harbor_panel(list,Color("302d2b"),Color("94724b"),3,9)
			var line=harbor_line(panel)
			var art=harbor_icon(k,line,52,Color("d5dce2"),true)
			if first!=null and i>=first:stamp_in(art,.02+.075*(i-first))
			var info=harbor_stack(line,2)
			txt(m.relics[k][0],22,table.CREAM,info)
			txt(m.qualities[int(m.quality[k])][0]+"  ·  "+m.relics[k][2],17,table.LIGHT,info)
			if complete:
				var eligible=not full and g.coins>=6
				var action_text="选购 6 金币" if eligible else ("船具已满" if full else "金币不足")
				var claim=harbor_action(action_text,claim_crate.bind(i) if eligible else Callable(),line,"buy")
				claim.custom_minimum_size.x=133
				claim.size_flags_horizontal=SIZE_SHRINK_END
				claim.font_size=17
		else:
			var masked=harbor_panel(list,Color("122737"),Color("536f7d"),3,11)
			var line=harbor_line(masked,12)
			harbor_icon("compass",line,45,Color("8197a0"))
			var text=txt("船具 %d  ·  未揭晓"%(i+1),21,table.LIGHT,line)
			text.size_flags_horizontal=SIZE_EXPAND_FILL
			text.autowrap_mode=TextServer.AUTOWRAP_OFF
			text.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	if not complete:
		harbor_action("揭晓下一件",reveal_crate.bind(1),list)
		harbor_action("全部揭晓",reveal_crate.bind(gifts.size()),list)

func equipment_lab():
	frame("全船具试装","开发者版   ·   独立存档")
	txt("试装或卸下不花金币，也不计作出售。仍受船具槽限制，卸下会失去镀层。")
	var filter=LineEdit.new()
	filter.placeholder_text="搜索名称、效果、品质或流派"
	filter.custom_minimum_size.y=49
	filter.add_theme_font_override("font",table.small)
	filter.add_theme_font_size_override("font_size",19)
	list.add_child(filter)
	filter.text=lab_query
	lab_slots_label=txt("",18,table.MINT)
	lab_results=VBoxContainer.new()
	lab_results.add_theme_constant_override("separation",8)
	list.add_child(lab_results)
	filter.text_changed.connect(lab_filter)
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
		b.icon=table.svg("item"+k,table.engravings.gears[k])
		b.add_theme_constant_override("icon_max_width",42)

func score_demos():
	frame("计分演示","开发者版   ·   不保存，也不计成就")
	txt("使用固定牌局，退出会回到自己的开发者航程。")
	row("普通一手   ·   10 分",table.start_session.bind("single"),true)
	row("五船具连锁   ·   乘风破浪",table.start_session.bind("high"))
	row("长连锁   ·   166 个计分步骤",table.start_session.bind("long"))
	if state.practice:row("退出演示",table.start_session.bind(false),true,footer)

func harbor():
	var shop=state.shop
	match current:
		"buy":
			back_key="supplies"
			frame("选择镀层对象","只可给素面牌加镀层   ·   %d 金币"%g.stock[arg].price)
			for c in g.deck:
				if not c.foil:act(card_name(c),"buy",[arg,c.id],"supplies")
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
			txt("先出售一件船具，再买入新船具并放在末位。出售计入次数，原镀层不会保留。")
			var comparison=table.rules.request("exchangePreview",[arg])
			if comparison.has("error"):
				txt(comparison.error)
				return
			for i in comparison.exchange.size():
				var option=comparison.exchange[i]
				var detail="售回 %d 金币   ·   "%option.sale
				detail+="售出并换装，余 %d 金币"%option.balance if option.balance>=0 else "差 %d 金币"%abs(option.balance)
				if option.finish:detail+="\n失去 "+m.foils[int(option.finish)][0]+" 镀层"
				if option.ok and option.tide<g.tide:detail+="   ·   潮能降至 %d"%option.tide
				gear_row(option.old,m.relics[option.old][0]+"   ·   "+detail+"\n"+m.relics[option.old][2],
					table.command.bind("exchange",[arg,i,offer.k,option.old],"supplies") if option.ok else Callable())
		"services":
			frame("港口商店",state.port+"   ·   %d 金币   ·   船具 %d / %d"%[g.coins,g.items.size(),state.slots])
			var workshop=harbor_line(list,6)
			workshop.custom_minimum_size.y=111
			var info=harbor_stack(workshop,3)
			info.size_flags_vertical=SIZE_SHRINK_CENTER
			fixed_label(info,"船坞改造",23,IVORY)
			fixed_label(info,"本港还可改造 %d 次"%maxi(0,int(shop.repairs-g.repairs)),18,PALE)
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
				if i in g.licenses:row(license[0]+"    已获得")
				else:upgrade_card(license[0],license[2],"compass",int(license[1]),table.command.bind("license",[i],"services") if g.coins>=license[1] else Callable())
		"event":
			var event=m.events[int(shop.event)]
			frame(event[0])
			txt(event[1])
			if shop.event==0:
				for i in g.items.size():act("交出   "+m.relics[g.items[i]][0],"encounter",[i])
			elif shop.event==2:
				for i in 4:act(m.suitsCN[i],"encounter",[i])
			else:act("接受奇遇","encounter",[0],"",true)
			if shop.event==3:act("驶入险道","next",["risk"])
		"yard":
			back_key="services"
			frame("船坞改造","余 %d 次   ·   %d 金币"%[shop.repairs-g.repairs,g.coins])
			txt("染色每港一次，花费 2 金币。" if shop.yardCosts.dye!=null else "本港已染色，下次进港可再染。")
			heading("打捞   ·   4 金币")
			for i in 3:go(card_name(shop.rescue[i]),"yard_confirm",["rescue",i])
			heading("选择一张牌")
			for c in g.deck:go(card_name(c),"alter",int(c.id))
		"alter":
			frame(card_name(g.deck[arg]))
			back_key="yard"
			var names={"remove":"移除","copy":"复刻","rank":"改变点数","dye":"改变花色","enchant":"替换镀层","temper":"强化","mark":"印记"}
			for op in names:
				var fee=shop.yardCosts[op]
				if fee==null:
					row(names[op]+"    ·    本港已用")
					continue
				var label_text=names[op]+"    ·    %d 金币"%fee
				if g.coins<fee or g.repairs>=shop.repairs:row(label_text)
				elif op in ["remove","copy"]:go(label_text,"yard_confirm",[op,arg])
				else:go(label_text,"repair",[op,arg])
		"repair":
			var op=arg[0]
			var id=arg[1]
			var card=g.deck[id]
			frame(card_name(card))
			back_key="alter"
			back_arg=id
			if op=="rank":
				for i in range(2,15):
					if i!=int(card.r):go(table.rank_of(i),"yard_confirm",[op,id,i])
			elif op=="dye":
				for i in 4:
					if i!=int(card.s):go(m.suitsCN[i],"yard_confirm",[op,id,i])
			else:
				var data={"enchant":m.foils,"temper":m.tempers,"mark":m.marks}[op]
				var field={"enchant":"foil","temper":"temper","mark":"mark"}[op]
				for i in data.size():
					if (op!="enchant" or i!=0) and i!=int(card.get(field,0)):
						go("    ".join(data[i]),"yard_confirm",[op,id,i])
		"yard_confirm":
			var op=arg[0]
			back_key="yard" if op=="rescue" else ("alter" if op in ["remove","copy"] else "repair")
			back_arg=null if op=="rescue" else (arg[1] if op in ["remove","copy"] else [op,arg[1]])
			frame("确认改造")
			var result=table.rules.request("yardPreview",arg)
			if result.has("error"):
				txt(result.error)
				return
			var change=result.yard
			var heading_text=card_name(change.before)
			if op=="remove":heading_text="移除   "+heading_text
			elif op=="copy":heading_text="复刻   "+heading_text
			elif op=="rescue":heading_text="打捞   "+heading_text
			else:heading_text+="  到  "+card_name(change.after)
			heading(heading_text)
			if op=="dye":
				for i in 4:
					if change.suitsBefore[i]!=change.suitsAfter[i]:
						txt("%s   %d 张  到  %d 张"%[m.suitsCN[i],change.suitsBefore[i],change.suitsAfter[i]])
			txt("花费 %d 金币   ·   确认后剩余 %d 金币"%[change.fee,change.coins])
			txt("本局永久生效   ·   本港还剩 %d 次改造"%change.remaining)
			act("确认改造   ·   %d 金币"%change.fee,"yard",arg,"yard",true)
