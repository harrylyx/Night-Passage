extends Control

var table
var title
var sub
var harbor_tab="store"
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
	var b=Button.new()
	var edge=table.GOLD if special else Color("345568")
	var bg=Color("654727") if special else Color("103149")
	b.add_theme_stylebox_override("normal",style(bg,edge))
	b.add_theme_stylebox_override("hover",style(bg.lightened(.11),table.GOLD))
	b.add_theme_stylebox_override("pressed",style(bg.darkened(.15),table.MINT))
	b.add_theme_stylebox_override("disabled",style(Color("0b2337"),Color("18384e")))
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
	var dark=ColorRect.new()
	dark.color=Color("020d1cb8")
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
	if key in ["store","services"]:
		var utility=row("设置",open.bind("settings"),false,top)
		utility.size_flags_horizontal=SIZE_SHRINK_END
		utility.custom_minimum_size=Vector2(109,75)
		utility.autowrap_mode=TextServer.AUTOWRAP_OFF
		utility.icon=harbor_icon_texture("helm",table.GOLD)
		utility.add_theme_constant_override("icon_max_width",24)
	sub=txt("",18,table.LIGHT,col)
	if key in ["store","services"]:
		harbor_tabs(col,key)
	scroll=ScrollContainer.new()
	scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical=SIZE_EXPAND_FILL
	col.add_child(scroll)
	list=VBoxContainer.new()
	list.add_theme_constant_override("separation",9)
	list.size_flags_horizontal=SIZE_EXPAND_FILL
	scroll.add_child(list)
	if key in ["store","services"] and (g.items or not g.eventDone or (table.rules.dev() and not state.practice)):
		var utilities=harbor_line(col,8)
		if g.items:harbor_action("船具管理",open.bind("tools"),utilities)
		if not g.eventDone:harbor_action("港口奇遇",open.bind("event"),utilities)
		if table.rules.dev() and not state.practice:harbor_action("试装",open.bind("lab"),utilities)
	footer=HBoxContainer.new()
	footer.add_theme_constant_override("separation",9)
	col.add_child(footer)
	back_key=harbor_tab if g.status=="store" else ("" if g.status=="play" else "end")
	back_arg=null
	match key:
		"end":settle()
		"store":supplies()
		"inspect_stock":inspect_stock()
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
		"buy","services","supplies","yard","alter","repair","yard_confirm","exchange","event","routes":harbor()
	if key in ["store","services"]:harbor_depart()
	if key not in ["end","store","services"]:
		if key in ["buy","inspect_stock","yard","alter","repair","yard_confirm","exchange","event","routes"]:
			harbor_action("返回",back,footer)
		else:
			row("返回牌桌" if back_key=="" else "返回",back,false,footer)
	if key not in ["settings","confirm","fleet","store","services","inspect_stock"]:
		if key in ["store","buy","services","supplies","yard","alter","repair","yard_confirm","exchange","event","routes"]:
			var utility=harbor_action("设置",open.bind("settings"),footer)
			utility.size_flags_horizontal=SIZE_SHRINK_END
			utility.custom_minimum_size.x=90
			utility.add_theme_font_size_override("font_size",19)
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
	b.add_theme_constant_override("icon_max_width",44)
	b.add_theme_constant_override("h_separation",12)
	return b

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

func harbor_action(label_text,cb,target,verb="utility"):
	var b=row(label_text,cb,false,target)
	var fill=Color("123349")
	var edge=Color("526b7a")
	var ink=table.CREAM
	var radius=8
	match verb:
		"buy":
			fill=Color("eac381"); edge=Color("ffdfa3"); ink=Color("352519"); radius=23
		"upgrade":
			fill=Color("224943"); edge=Color("7fd2ba"); ink=Color("dbfff3"); radius=5
		"sail":
			fill=Color("e5be79"); edge=Color("ffe2a6"); ink=Color("342216"); radius=11
	var normal=style(fill,edge,4)
	normal.set_corner_radius_all(radius)
	var hover=normal.duplicate()
	hover.bg_color=fill.lightened(.10)
	var press=normal.duplicate()
	press.bg_color=fill.darkened(.14)
	var disabled=normal.duplicate()
	disabled.bg_color=Color("122638")
	disabled.border_color=Color("466174")
	var focus=style(Color.TRANSPARENT,Color("fff2c1"),4)
	focus.set_border_width_all(2)
	focus.set_corner_radius_all(radius)
	for pair in [["normal",normal],["hover",hover],["pressed",press],["disabled",disabled],["focus",focus]]:
		b.add_theme_stylebox_override(pair[0],pair[1])
	for key in ["font_color","font_hover_color","font_focus_color","font_pressed_color"]:
		b.add_theme_color_override(key,ink)
	b.add_theme_color_override("font_disabled_color",Color("afc4cf"))
	b.custom_minimum_size=Vector2(0,75) # 44 CSS px even at the short 320×568 reference.
	b.add_theme_font_size_override("font_size",22)
	return b

func harbor_tabs(target,key):
	var tabs=harbor_line(target,8)
	for item in [["store","货架","anchor"],["services","船坞","knot"]]:
		var chosen=key==item[0]
		var tab=harbor_action(item[1],open.bind(item[0]),tabs)
		tab.icon=harbor_icon_texture(item[2],table.GOLD if chosen else table.LIGHT)
		tab.add_theme_constant_override("icon_max_width",30)
		tab.add_theme_constant_override("h_separation",9)
		tab.button_pressed=chosen
		tab.accessibility_name=item[1]+("，当前" if chosen else "")
		if chosen:
			var selected=style(Color("244158"),table.GOLD,4)
			selected.border_width_bottom=3
			tab.add_theme_stylebox_override("normal",selected)
			tab.add_theme_stylebox_override("hover",selected)
			tab.add_theme_stylebox_override("pressed",selected)

func harbor_depart():
	var depart=harbor_action("离港 · 选择航线",open.bind("routes"),footer,"sail")
	depart.icon=harbor_icon_texture("compass",Color("36271a"))
	depart.add_theme_constant_override("icon_max_width",32)

func harbor_section(name,detail=""):
	var band=harbor_line(list)
	var label=txt(name,23,table.GOLD,band)
	label.size_flags_horizontal=SIZE_EXPAND_FILL
	if detail:txt(detail,17,table.LIGHT,band).autowrap_mode=TextServer.AUTOWRAP_OFF

func product_card(name,detail,badge,key,fee,action,cb,tint,relic=false,marks=0,rim="",kind=""):
	var card=harbor_panel(list,Color("102a40"),tint.darkened(.47),4,9)
	var layout=harbor_line(card,9)
	var inspect=Button.new()
	inspect.accessibility_name="查看 "+name
	inspect.custom_minimum_size.y=94
	inspect.size_flags_horizontal=SIZE_EXPAND_FILL
	inspect.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
	inspect.add_theme_stylebox_override("hover",style(Color("183c53"),Color("427089"),0))
	inspect.add_theme_stylebox_override("pressed",style(Color("081e31"),tint,0))
	inspect.pressed.connect(open.bind("inspect_stock",[name,detail,badge,key,fee,action,cb,tint,relic,kind]))
	layout.add_child(inspect)
	var info=harbor_line(inspect,9)
	info.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	if rim.is_empty():rim="0a1f33"
	var medallion=harbor_panel(info,Color(rim),tint.darkened(.48),0,4)
	medallion.size_flags_vertical=SIZE_SHRINK_CENTER
	harbor_icon(key,medallion,67,tint if not relic else Color.WHITE,relic)
	var about=harbor_stack(info,1)
	about.size_flags_vertical=SIZE_SHRINK_CENTER
	if badge:
		var grade=harbor_line(about,4)
		for i in marks:harbor_icon("star",grade,12,tint)
		var tier=txt(badge,16,tint,grade)
		tier.autowrap_mode=TextServer.AUTOWRAP_OFF
		tier.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
		tier.size_flags_horizontal=SIZE_EXPAND_FILL
	var product_name=txt(name,23,table.CREAM,about)
	product_name.autowrap_mode=TextServer.AUTOWRAP_OFF
	product_name.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	var abstract=txt(detail,16,table.LIGHT,about)
	abstract.autowrap_mode=TextServer.AUTOWRAP_OFF
	abstract.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	var buy=harbor_action("",cb,layout,"buy")
	buy.size_flags_horizontal=SIZE_SHRINK_END
	buy.size_flags_vertical=SIZE_SHRINK_CENTER
	buy.custom_minimum_size.x=125
	buy.accessibility_name="%s：%s，%d 金币"%[name,action,fee]
	var words=harbor_stack(buy,1)
	words.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	words.offset_top=10
	var ink=Color("352519") if cb.is_valid() else Color("afc4cf")
	var price=txt("%d 金币"%fee,21,ink,words)
	price.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	var label=txt(action,17,ink,words)
	label.autowrap_mode=TextServer.AUTOWRAP_OFF
	label.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER

func stock_price(target,fee):
	var price=harbor_panel(target,Color("172c39"),Color("806b45"),0,5)
	price.custom_minimum_size.x=134
	var coin=harbor_line(price,5)
	harbor_icon("star",coin,22,table.GOLD)
	var amount=txt(" %d 金币"%fee,20,table.GOLD,coin)
	amount.autowrap_mode=TextServer.AUTOWRAP_OFF
	amount.vertical_alignment=VERTICAL_ALIGNMENT_CENTER

func inspect_stock():
	container.position.y=150
	container.size.y=575
	back_key="store"
	frame(arg[0],"%s  ·  %d 金币  ·  余额 %d 金币"%[arg[2],arg[4],g.coins])
	var art=harbor_icon(arg[3],list,124,Color.WHITE if arg[8] else arg[7],arg[8])
	art.size_flags_horizontal=SIZE_SHRINK_CENTER
	heading("道具效果")
	txt(arg[1],22,table.CREAM)
	if arg[9]:txt(arg[9],18,table.LIGHT)
	var checkout=harbor_line(list,9)
	stock_price(checkout,arg[4])
	var buy=harbor_action(arg[5],arg[6],checkout,"buy")
	buy.accessibility_name="%s：%s，%d 金币"%[arg[0],arg[5],arg[4]]

func gear_product(k,price,action,cb,gift=false):
	var tier=int(m.quality[k])
	var tints=[Color("a9c5d1"),Color("87caff"),Color("c7b0f0"),Color("ffcc85")]
	var r=m.relics[k]
	var badge=m.qualities[tier][0]
	if gift:badge="远洋箱 · "+badge
	product_card(r[0],r[2],badge,k,price,action,cb,tints[tier],true,tier+1,"392c20" if gift else "",
		"这是远洋箱中的一件。每港可选一件。" if gift else "")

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
	var panel=harbor_panel(list,Color("122e34"),Color("456d65"),4,10)
	var stack=harbor_stack(panel,9)
	var lead=harbor_line(stack)
	harbor_icon(key,lead,48,Color("9ce0cb"))
	var head=harbor_stack(lead,1)
	txt(name,24,table.CREAM,head)
	if detail:txt(detail,18,table.LIGHT,head)
	if not values.is_empty():
		var progress=harbor_line(stack,7)
		for i in 2:
			if i:harbor_icon("arrow",progress,25,table.MINT)
			var well=harbor_panel(progress,Color("0a2631") if not i else Color("224841"),Color("315963") if not i else Color("66aa98"),0,7)
			well.size_flags_horizontal=SIZE_EXPAND_FILL
			var labels=harbor_stack(well,1)
			txt("当前" if not i else "升级后",16,table.LIGHT if not i else table.MINT,labels).horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
			var score=txt("%d×%d"%[values[i][0],values[i][1]],25,table.CREAM,labels)
			score.add_theme_font_override("font",table.NUM)
			score.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	var label_text=("升级  ·  %d 金币"%fee) if cb.is_valid() else blocked
	var upgrade=harbor_action(label_text,cb,stack,"upgrade")
	upgrade.accessibility_name=name+"："+label_text

func lesson_row(i,fee,op,args,dest):
	var base=state.bases[i]
	upgrade_card(m.hands[i][0],"牌型  ·  等级 %d"%g.levels[i],"deck",fee,
		table.command.bind(op,args,dest) if g.coins>=fee else Callable(),"金币不足",base)

func harbor_category(name,description,key,relic=false):
	var banner=harbor_panel(list,Color("283440") if relic else Color("203932"),Color("94724b") if relic else Color("558f80"),3,8)
	var line=harbor_line(banner,9)
	harbor_icon(key,line,44,table.GOLD if relic else table.MINT,relic)
	var title_label=txt(name,23,table.GOLD if relic else table.MINT,line)
	title_label.size_flags_horizontal=SIZE_EXPAND_FILL
	title_label.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	var note=txt(description,17,table.LIGHT,line)
	note.autowrap_mode=TextServer.AUTOWRAP_OFF
	note.vertical_alignment=VERTICAL_ALIGNMENT_CENTER

func supplies():
	var shop=state.shop
	frame("港口商店",state.port+"   ·   %d 金币   ·   船具 %d / %d"%[g.coins,g.items.size(),state.slots])
	harbor_section("船具货架","%d 件在售"%shop.stockGroups.relic.size())
	stock_rows("relic","supplies")
	if shop.stockGroups.relic.is_empty():txt("船具暂时售罄，可刷新货架。")
	harbor_action("刷新货架  ·  %d 金币"%shop.refresh,table.command.bind("reroll",[],"supplies") if g.coins>=shop.refresh else Callable(),list)
	if g.ship==2 and int(g.leg)%3==2 and not g.bonus:act("领取海盗补给","supply",["bonus",0],"supplies")
	if not g.crate:
		harbor_category("远洋箱","任选一件","chest",true)
		for i in shop.gifts.size():
			var k=shop.gifts[i]
			var full=g.items.size()>=int(state.slots)
			var cb=table.command.bind("supply",["cache",i],"supplies") if g.coins>=6 and not full else Callable()
			gear_product(k,6,"选购" if cb.is_valid() else ("船具槽已满" if full else "金币不足"),cb,true)
	else:txt("远洋箱已选购。")
	if not shop.stockGroups.foil.is_empty():
		harbor_section("牌面镀层")
		stock_rows("foil","supplies")
	if not g.scrollBought:
		harbor_category("航令","任选一份","note")
		for i in m.scrolls.size():
			product_card(m.scrolls[i][0],m.scrolls[i][1],"航令","note",3,"购买" if g.coins>=3 else "金币不足",table.command.bind("supply",["scroll",i],"supplies") if g.coins>=3 else Callable(),Color("99d4ba"),false,0,"254035","每港可购买一份航令。")
	else:txt("本港已购买航令。")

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
			frame("选择航线")
			if not shop.nextStorm.is_empty():
				heading("前方风暴   ·   "+shop.nextStorm[1])
				txt("避风港已免疫" if "harbor" in g.items else shop.nextStorm[2])
			act("安全航线   ·   正常奖励   ·   目标 "+shop.routes[0],"next",["safe"],"",true)
			act("险道   ·   目标 +40%，过关多赚 7 金币\n目标 "+shop.routes[1],"next",["risk"])
			if int(g.leg)%3==0:
				var extra="，信鸽加送航令与升级" if 4 in g.licenses else ""
				act("捷径   ·   跳至风暴，获得 4 金币与 4 潮能"+extra+"\n目标 "+shop.routes[2],"next",["skip"])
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
			harbor_section("扑克牌与牌型")
			var yard=harbor_action("船坞改造  ·  余 %d 次"%maxi(0,int(shop.repairs-g.repairs)),open.bind("yard"),list,"upgrade")
			yard.icon=harbor_icon_texture("knot",Color.WHITE)
			yard.add_theme_constant_override("icon_max_width",30)
			if not shop.stockGroups.lesson.is_empty():
				heading("货架上的牌型升级")
				stock_rows("lesson","services")
			if not g.pack:
				heading("自选课程   ·   每港一次")
				for i in m.hands.size():lesson_row(i,4,"supply",["lesson",i],"services")
			else:txt("本港已研习自选课程。")
			heading("船体与航行许可")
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
