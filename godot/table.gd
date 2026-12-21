extends "res://paint.gd"

var rules = preload("res://rules.gd").new()
var fx = preload("res://sound.gd").new()
var pages
var state = {}
var meta
var g
var prefs
var selection = []
var cards = {}
var layout = []
var preview
var remaining = ""
var discard_error
var boost = false
var time = 0.
var phase = "idle"
var since = 0.
var after = {}
var beat = {}
var hand = {}
var pulse_time = -9.
var gear_time = {}
var burst_time = -9.
var digits_time = -9.
var drops = []
var step_index = 0
var next_step = 0.
var tooltip = ""
var notice_until = -1.
var demo = false
var smoke = false
var script_index = 0
var deck_count = 0
var hovered = -1
var menu_open = false
var commands=[]
var last_action_state=[]
var speed = 1.
var motion = 1.
var queued_demo = []
var quitting = false
var trails = []
var result_sound = false
var visual_beats = []
var previous_beat = {}
var wave_energy = 0.0
var wave_target = 0.0
var lightning_at = -99.0
var lightning_used = false
var result_tier = 0
var last_input = 0.0
var display_clock = 0.0
var resting = false

func _ready():
	setup_art()
	add_child(fx)
	pages = preload("res://pages.gd").new()
	pages.table = self
	for i in 2:
		var action=preload("res://keycap.gd").new()
		action.table=self
		action.role="sail" if i else "plain"
		action.face_width=218 if i else 174
		action.face_height=48
		action.font_size=22
		action.focus_mode=FOCUS_NONE
		action.position=Vector2(262 if i else 43,885)
		action.custom_minimum_size=Vector2(234 if i else 195,75)
		action.pressed.connect(table_action.bind(i))
		commands.append(action)
		add_child(action)
	add_child(pages)
	var options = OS.get_cmdline_user_args()
	demo = rules.dev() and "--demo" in options
	smoke = "--smoke" in options
	if not demo and not OS.has_feature("web") and DisplayServer.get_name()!="headless":
		var area=DisplayServer.screen_get_usable_rect()
		var factor=minf(1.,(area.size.y-64.)/960.)
		get_window().size=Vector2i(540*factor,960*factor)
		get_window().position=area.get_center()-get_window().size/2
	rules.testing = demo or smoke
	if not rules.start():
		show_error("未找到规则程序。请使用完整的应用，或为编辑器安装 Node.js。")
		return
	start_session("high" if demo else false)
	if not OS.has_feature("web"):get_tree().auto_accept_quit=false
	if demo:
		# End the recorded take with a short fade and let the mixer drain.
		create_tween().tween_interval(11.25).finished.connect(fx.fade_out)
		queued_demo = [[.87,"pick",34],[1.1,"pick",31],[1.31,"pick",21],[1.75,"discard"],[2.85,"pick",3],[3.07,"pick",16],[3.29,"pick",29],[3.52,"pick",11],[3.76,"pick",24],[4.12,"boost"],[4.70,"play"]]
	if smoke: call_deferred("verify")

func show_error(message):
	var prompt=AcceptDialog.new()
	add_child(prompt)
	prompt.title="夜航牌局"
	prompt.dialog_text=message
	prompt.confirmed.connect(get_tree().quit)
	prompt.popup_centered()
	push_error(message)

func _notification(what):
	if what==NOTIFICATION_WM_CLOSE_REQUEST and not quitting and is_inside_tree():
		quitting=true
		fx.fade_out()
		await get_tree().create_timer(.24).timeout
		get_tree().quit()

func _exit_tree():
	rules.stop()

func start_session(trial):
	if trial and not rules.dev():return
	pages.close()
	pages.reset_crate_ui()
	var settings = prefs
	var data = rules.begin(trial)
	if data.has("error"):
		show_error(data.error)
		return
	meta=data.meta
	if trial and settings:
		for key in ["sound","water","fast","calm"]:
			data = rules.request("pref",[key,settings[key]])
	cards.clear()
	gear_time.clear()
	apply_state(data)
	fx.play("cardFan1",-12.,1.12)

func apply_state(data):
	state = data
	g = data.g
	prefs = data.prefs
	scenery(floori(g.leg/3.)%8,int(g.ship),g.hazard!="")
	fx.configure(prefs)
	motion = .18 if prefs.calm else 1.
	speed = 1.0
	last_input=time
	resting=false
	selection.clear()
	boost = false
	preview = null
	discard_error = ""
	phase = "idle"
	beat = {}
	hand = {}
	hovered = -1
	arrange()
	if data.has("warning"): notify_user(data.warning)
	if g.status != "play": pages.open("end" if g.status!="store" else "store")

func command(op,args=[],page=""):
	var data = rules.request(op,args)
	if data.has("error"):
		notify_user(data.error)
		return false
	var keep = selection.duplicate()
	var wind = boost
	pages.close()
	if op=="next" or op=="new":
		pages.reset_crate_ui()
		cards.clear()
		gear_time.clear()
		fx.play("cardFan1",-11.)
		if op=="next":fx.play("creak1",-16.,.78)
	apply_state(data)
	if op in ["pref","shift","navigate","useScroll"] and g.status=="play":
		selection=keep
		boost=wind and g.tide>=3
		peek()
	if op in ["buy","exchange","tryGear","license","supply","yard","sell","refitShip","polish","reroll"]:
		fx.play("handleCoins",-8.)
	elif op=="shift": fx.play("metalLatch",-10.)
	else: fx.play("metalClick",-7.)
	if page!="": pages.open(page)
	return true

func notify_user(msg):
	tooltip = msg
	notice_until = time+1.85
	if menu_open: pages.notice(msg)

func peek():
	var r = rules.request("peek",[selection,boost])
	preview = r.preview
	remaining = r.remaining
	discard_error = r.discard

func pick(id):
	last_input=time
	if phase!="idle" or not cards.has(id): return
	if id in selection:
		selection.erase(id)
		fx.play("cardPlace2",-6.,.84)
	else:
		if selection.size()>=5:
			notify_user("每手最多选五张牌")
			return
		selection.append(id)
		fx.slide(1.16+.05*selection.size(),-8.)
	cards[id].tapped = time
	peek()

func flip_boost():
	if g.tide<3 or g.hazard=="silence":
		pages.open("tide")
		return
	boost=not boost
	fx.play("splash_07",-10.,1.34 if boost else .97)
	peek()

func arrange():
	layout = g.hand.duplicate()
	layout.sort_custom(func(i,j):
		var a=g.deck[int(i)]
		var b=g.deck[int(j)]
		if prefs.sort=="rank": return a.r>b.r if a.r!=b.r else a.s<b.s
		return a.s<b.s if a.s!=b.s else a.r>b.r)
	var cols=maxi(4,ceili(layout.size()*.5))
	var dx=518./cols
	var next={}
	var order=0
	for i in layout.size():
		var id = int(layout[i])
		var target = Vector2(11+dx*(i%cols+.5),673+142*floori(float(i)/cols))
		var c = cards.get(id)
		if not c:
			c={"born":time+.039*order*motion,"p":target,"lift":0.,"vel":0.,"hit":-10.,"tapped":-10.,"voice":false}
			order+=1
		c.target = target
		c.w = dx-10
		next[id]=c
	cards=next
	deck_count=g.stack.size()

func submit(op):
	if phase!="idle": return
	if not preview:
		notify_user("请先选 1～5 张牌")
		return
	var error=preview.err if op=="play" else discard_error
	if error:
		notify_user(error)
		return
	var result=rules.request(op,[selection,boost] if op=="play" else [selection])
	if result.has("error"):
		notify_user(result.error)
		return
	after=result
	since=time
	notice_until=-1.
	hovered=-1
	if op=="play":
		phase="score"
		hand=result.last
		fx.last_hit=""
		step_index=0
		previous_beat={}
		visual_beats=build_beats(hand.steps)
		result_tier=score_tier(hand.points)
		lightning_used=false
		next_step=time+.10
		fx.play("cardShove2",-9.,.93)
		if prefs.fast or prefs.calm:
			fx.reward(result_tier,after.g.status in ["won","victory"])
			finish()
	else:
		phase="discard"
		fx.play("cardFan1",-11.,1.12)
		fx.play("riffle",-6.,1.05)
		for i in selection.size():
			get_tree().create_timer(.055*i+.02).timeout.connect(fx.slide.bind(1.12-.08*i,-11.))

func skip():
	if phase=="idle":return
	fx.play("cardPlace2",-8.)
	finish()

func finish():
	for id in selection: cards.erase(int(id))
	apply_state(after)
	after={}
	burst_time=-9.
	pulse_time=-9.
	digits_time=-9.
	wave_target=0.0
	lightning_at=-99.0
	drops.clear()
	trails.clear()

func scatter(origin,n,col,energy=1.):
	if prefs.calm:return
	for i in n:
		var v=Vector2(randf_range(-92,92),randf_range(-182,-42))*energy
		drops.append({"p":origin,"v":v,"birth":time,"life":randf_range(.28,.59),"size":randf_range(1.,3.1),"c":col,"star":i%4==0})

func score_tier(points):
	var gain=float(points)/maxf(1.,float(g.goal))
	if gain>=40.0:return 3
	if gain>=4.0:return 2
	if gain>=1.0:return 1
	return 0

func build_beats(steps):
	var result=[]
	for i in steps.size():
		var step=steps[i].duplicate()
		step["count"]=1
		if steps.size()>=50 and not result.is_empty() and step.get("retrigger"):
			var prev=result[-1]
			var same=step.get("id")!=null and prev.get("id")==step.get("id") and prev.get("source")==step.get("source") and prev.name==step.name
			if same and prev["count"]<8:
				step["count"]=prev["count"]+1
				result[-1]=step
				continue
		result.append(step)
	return result

func strike():
	previous_beat=beat if not beat.is_empty() else visual_beats[0]
	beat=visual_beats[step_index]
	pulse_time=time
	var src=beat.get("source")
	var id=beat.get("id")
	var raw_points=float(beat.a)*float(beat.b)
	var ratio=raw_points/maxf(1.0,float(g.goal))
	wave_target=maxf(wave_target,clampf(log(1.0+ratio)/log(25.0),0.,1.))
	var peak=maxf(1.0,float(previous_beat.b))
	var surge=float(beat.b)/peak
	if not prefs.calm and not lightning_used and (surge>=4.0 and ratio>=4.0 or ratio>=40.0):
		lightning_at=time
		lightning_used=true
		fx.thunder()
	var wait=.176
	if id!=null and cards.has(int(id)):
		var c=cards[int(id)]
		c.hit=time
		scatter(c.target-Vector2(0,65),2+score_tier(raw_points)*2,GOLD,.64)
	if src and src in g.items:
		var pos=gear_center(g.items.find(src))
		gear_time[src]=time
		scatter(pos,3+score_tier(raw_points)*3,GOLD)
		if not prefs.calm:
			var tint=Color("ffad85") if beat.b!=previous_beat.b else BLUE
			var target=Vector2(345 if beat.b!=previous_beat.b else 194,476)
			trails.append({"start":pos,"end":target,"birth":time,"tint":tint,"arch":pos.lerp(target,.44)+Vector2((pos.x-270.)*.18,32.)})
		wait=.216
	elif beat.name in ["五件齐鸣","破浪","乘风"]:
		for k in g.items:gear_time[k]=time
		wait=.27
		burst_time=time
		scatter(Vector2(268,485),7+score_tier(raw_points)*5,MINT)
	elif step_index==0: wait=.27
	elif id==null:wait=.121
	if hand.steps.size()>=50:
		wait=minf(wait,.105 if step_index>0 and step_index<visual_beats.size()-1 else .21)
	fx.pulse(beat,step_index)
	step_index+=1
	next_step=time+wait/speed

func rolled(before,after_text,value,fraction):
	if before==value or fraction>=.99:return after_text
	var v=lerpf(float(before),float(value),1.-pow(1.-fraction,3.))
	if absf(v)>=1e11:return after_text
	var label_text=str(int(v))
	var grouped=""
	while label_text.length()>3:
		grouped=","+label_text.right(3)+grouped
		label_text=label_text.left(-3)
	return label_text+grouped

func table_action(i):
	if menu_open:return
	last_input=time
	if phase!="idle":
		if i==0:skip()
	else:submit("play" if i else "discard")

func refresh_actions():
	var busy=phase!="idle"
	var stamp=[busy,menu_open,boost,g.throws,g.plays,selection.size()]
	if stamp==last_action_state:return
	last_action_state=stamp
	for i in 2:
		var b=commands[i]
		b.visible=not menu_open
		b.glyph=("sail" if i else ("fast" if busy else "discard"))
		b.caption=("乘风出牌" if boost else "出牌  %d"%g.plays) if i else ("跳过计分" if busy else "弃牌  %d"%g.throws)
		b.accessibility_name=b.caption
		b.disabled=(busy and i==1) or (not busy and (not selection or (i==0 and g.throws==0)))
		b.mouse_default_cursor_shape=CURSOR_ARROW if b.disabled else CURSOR_POINTING_HAND
		b.queue_redraw()

func _process(delta):
	if not g:return
	refresh_actions()
	time+=delta
	var dt=minf(delta,.033)
	wave_energy=lerpf(wave_energy,wave_target,1.-exp(-5.*delta))
	fx.wave_mix(wave_energy,phase!="idle")
	var settled=phase=="idle" and time-last_input>2.5
	if not demo and (menu_open or settled) and wave_energy<.015:
		if not resting:
			resting=true
			queue_redraw()
		return
	resting=false
	display_clock+=delta
	for id in cards:
		var c=cards[id]
		var lift=1. if id in selection else (.27 if id==hovered and not menu_open else 0.)
		c.vel+=((lift-c.lift)*565.-c.vel*34.)*dt
		c.lift+=c.vel*dt
		c.p=c.p.lerp(c.target,1.-exp(-17.*dt))
		if time>c.born+.105 and not c.voice:
			c.voice=true
			fx.slide(.91+float(layout.find(id))*.037,-17.)
	if phase=="score" and time>=next_step:
		if step_index<visual_beats.size():strike()
		else:
			phase="crest"
			digits_time=time
			burst_time=time
			result_sound=false
			if result_tier>0:
				wave_target=maxf(wave_target,.37+result_tier*.19)
				fx.play("splash_04",-21.+result_tier*2,.82+result_tier*.12)
	if phase=="crest":
		var age=(time-digits_time)*sqrt(speed)
		if age>.24 and not result_sound:
			result_sound=true
			fx.reward(result_tier,after.g.status in ["won","victory"])
		if result_tier>0 and age>.11 and age<.68 and randf()<delta*(10.+result_tier*12.):
			scatter(Vector2(20+500*(age-.11)/.57,478),2,GOLD if hand.crest else MINT,.81)
		if age>(.54 if result_tier==0 else .84+result_tier*.12):
			phase="collect"
			since=time
			fx.play("cardFan1",-13.,.93)
	elif phase in ["discard","collect"] and (time-since)*speed>.34+.047*selection.size():
		finish()
	var t=display_clock*motion
	var sea_energy=wave_energy if not prefs.calm else 0.0
	var roll=2.0+sea_energy*6.5
	ship.position=Vector2(16+sin(t*1.22)*roll,65+sin(t*(2.1+sea_energy*.5))*roll-2.-sea_energy*6.)
	ship.rotation=(.015+sea_energy*.045)*sin(t*1.68-.6)
	ocean.set_shader_parameter("clock",t)
	ocean.set_shader_parameter("swell",sea_energy)
	ocean.set_shader_parameter("front",.5+.35*sin(t*1.45))
	surf.set_shader_parameter("clock",t)
	var age=(time-burst_time)*sqrt(speed)
	surf.set_shader_parameter("front",-.15+1.28*clampf(age/.79,0.,1.))
	surf.set_shader_parameter("swell",(clampf(1.6-age,0.,1.)*.64+sea_energy*.32)*motion if result_tier>0 or phase=="score" else 0.)
	surf.set_shader_parameter("quiet",0.18 if phase=="idle" else 0.60+sea_energy*.4)
	surf.set_shader_parameter("gold",1. if g.wave>=3 else 0.)
	for i in range(drops.size()-1,-1,-1):
		if time-drops[i].birth>drops[i].life:drops.remove_at(i)
	while trails and (time-trails[0].birth)*speed>.31:trails.pop_front()
	if demo and script_index<queued_demo.size() and time>=queued_demo[script_index][0]:
		var ev=queued_demo[script_index]
		script_index+=1
		match ev[1]:
			"pick":pick(ev[2])
			"boost":flip_boost()
			_:submit(ev[1])
	queue_redraw()

func gear_center(i):
	return Vector2(91+(i+.5)*(432./state.slots),333)

func _draw():
	if not g:return
	draw_top()
	var flash=1.-(time-lightning_at)/.28
	if flash>0. and not prefs.calm:
		var mark=PackedVector2Array([Vector2(429,77),Vector2(400,110),Vector2(420,109),Vector2(378,156)])
		draw_polyline(mark,Color(BLUE,.30*flash),7.,true)
		draw_polyline(mark,Color(CREAM,.75*flash),2.,true)
	draw_tools()
	draw_score()
	draw_deck()
	for strand in trails:
		var progress=(time-strand.birth)*speed/.31
		var point=strand.start
		for j in 13:
			var alpha=clampf((progress-.025*(12-j))*1.4,0.,1.)
			var next=strand.start.bezier_interpolate(strand.arch,strand.arch,strand.end,alpha)
			var fade=(j/12.)*sin(PI*progress)
			if j>0:rule(point,next,Color(strand.tint,fade),1.+fade*2.)
			point=next
		glint(point,5.*sin(PI*progress),CREAM)
	for d in drops:
		var a=time-d.birth
		var p=d.p+d.v*a+Vector2(0,266*a*a)
		var c=Color(d.c,1.-pow(a/d.life,2))
		if d.star:glint(p,d.size*1.8,c)
		else:draw_circle(p,d.size*.63,c,true,-1.,true)
	if time<notice_until and not menu_open:
		box(Rect2(51,551,438,46),INK,GOLD)
		label(tooltip,60,573,420,17,GOLD)

func draw_top():
	var dev=rules.dev()
	symbol("compass",Vector2(34,31),31,GOLD)
	label("夜航牌局",57,24,121,26,GOLD,big,HORIZONTAL_ALIGNMENT_LEFT)
	label("开发者版" if dev else "N I G H T   P A S S A G E",58,47,122,11,MINT if dev else LIGHT,small if dev else latin,HORIZONTAL_ALIGNMENT_LEFT)
	var nav=["战绩","牌型","航线","设置"]
	for i in 4:
		var x=279+i*70 if dev else 231+i*80
		symbol(["cup","deck","map","helm"][i],Vector2(x,21),21,LIGHT)
		label(nav[i],x-30,45,60,15,LIGHT,small)
	if dev:
		box(Rect2(185,8,57,47),Color("193849"),MINT if state.practice else HAIR,6)
		label("退出" if state.practice else "开发",185,31,57,18,MINT)
	trim(Rect2(16,65,508,222),Color(GOLD,.63))
	for i in 12:
		var lum=.27+.17*sin(display_clock*motion*2.2+i*1.8)
		glint(Vector2(27+(i*97)%478,74+(i*37)%66),1.2+(i%3)*.46,Color(CREAM,lum))
	var port=state.port+"   ·   "+(["启航","远航","风暴"][int(g.leg)%3])
	label(port,34,96,272,23,GOLD,big,HORIZONTAL_ALIGNMENT_LEFT)
	label("第 %d 海域     /     航段 %d · 3"%[1+floori(g.leg/3.),int(g.leg)%3+1],35,129,235,15,LIGHT,small,HORIZONTAL_ALIGNMENT_LEFT)
	var text=state.score
	var bar=clampf(g.score/g.goal,0.,1.)
	if phase=="collect":
		text=after.score
		bar=lerpf(bar,clampf(after.g.score/g.goal,0.,1.),minf(1.,(time-since)*5.))
	var wide=clampf(NUM.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,43).x,30.,153.)
	label(text,33,171,wide+2,43,CREAM,NUM)
	label("/ "+state.goal,43+wide,176,251-wide,18,CREAM,latin,HORIZONTAL_ALIGNMENT_LEFT)
	box(Rect2(35,201,235,7),Color("325061"),Color.TRANSPARENT,3)
	if bar>0:box(Rect2(35,201,235*bar,7),MINT,Color.TRANSPARENT,3)
	box(Rect2(386,79,122,38),Color("f8c274") if g.wave>=3 else Color("081a2bf2"),GOLD)
	symbol("wave",Vector2(407,98),21,INK if g.wave>=3 else GOLD)
	label("破浪 ×%d"%(3 if g.rig else 2) if g.wave>=3 else "蓄浪 %d/3"%g.wave,424,98,75,16,INK if g.wave>=3 else GOLD)
	box(Rect2(22,239,496,40),Color("06192bbd"),Color.TRANSPARENT,5)
	if g.hazard and not prefs.calm:
		for i in 29:
			var a=fmod(time*1.5+i*.381,1.)
			var p=Vector2(42+(73*i)%450-16*a,71+a*154)
			rule(p,p+Vector2(-4,10),Color(BLUE,.28*sin(a*PI)))
	for i in 4:
		var x=33+i*124
		var val=[g.plays,g.throws,g.coins,deck_count][i]
		label(["出牌","弃牌","金币","牌库"][i],x,260,45,16,LIGHT,small)
		label(str(int(val)),x+51,259,49,24,GOLD if i==2 else CREAM,NUM,HORIZONTAL_ALIGNMENT_LEFT)
		if i!=3:jewel(Vector2(x+106,260),3,HAIR)

func draw_tools():
	label("船具",15,318,65,19,GOLD)
	label("%d / %d"%[g.items.size(),state.slots],15,346,65,15,LIGHT,latin)
	for i in int(state.slots):
		var pos=gear_center(i)
		var side=64 if state.slots==5 else 58
		var key=g.items[i] if i<g.items.size() else ""
		var a=time-gear_time.get(key,-9.)
		var hit=exp(-8.*a)*sin(18.*a)*motion
		var s=1.+.24*hit
		var tilt=hit*.155*(-1 if i%2 else 1)
		draw_set_transform(pos-Vector2(0,10*hit),tilt,Vector2(s,1.+.13*hit))
		var r=Rect2(-side*.5,-33,side,66)
		if key:
			var color=[LIGHT,BLUE,Color("dcafff"),GOLD][int(meta.quality[key])]
			box(r,Color("0b2334"),Color(color,.38),9)
			if a<.44:
				draw_arc(Vector2.ZERO,30+18*a/.44,0,TAU,50,Color(GOLD,1.-a/.44),2.,true)
				draw_circle(Vector2.ZERO,30,Color(GOLD,(1.-a/.44)*.25))
			var stamp=svg("item"+key,engravings.gears[key])
			draw_texture_rect(stamp,r.grow(-8),false)
			if g.finish.has(key):jewel(Vector2(0,28),5,MINT)
		else:
			draw_circle(Vector2.ZERO,24,Color("061a2bb0"),true,-1.,true)
			draw_arc(Vector2.ZERO,24.,0.,TAU,64,Color("2a4959"),1.,true)
			symbol("anchor",Vector2.ZERO,23,Color("51717f"))
		normal()
	rule(Vector2(24,371),Vector2(516,371),Color("2b475b"))
	pip(g.breeze,Vector2(37,398),23,BLUE)
	label("顺风",53,398,45,17,CREAM)
	for i in int(state.cap):
		var dx=178./state.cap
		var x=111+dx*i
		draw_colored_polygon(PackedVector2Array([Vector2(x+4,392),Vector2(x+dx-3,392),Vector2(x+dx-7,405),Vector2(x,405)]),MINT if i<g.tide else Color("365165"))
	label("%d / %d"%[g.tide,state.cap],289,398,62,16,LIGHT,latin)
	if boost:box(Rect2(364,379,160,39),MINT,Color.TRANSPARENT,5)
	else:rule(Vector2(361,387),Vector2(361,409),HAIR)
	symbol("sail",Vector2(389,398),22,INK if boost else MINT)
	label("已乘风 ×2" if boost else "乘风 ×2",406,398,101,17,INK if boost else MINT)

func draw_score():
	for y in [428,550]:
		rule(Vector2(16,y),Vector2(524,y),Color("847352"))
		for x in [17,523]:jewel(Vector2(x,y),4)
	var caption=""
	var center=Vector2(270,475)
	if phase in ["crest","collect"]:
		caption="本手得分  ·  "+meta.hands[int(hand.h)][0]
		if hand.crest:caption+="  ·  破浪"
		var age=(time-digits_time)*sqrt(speed)
		var text=hand.total
		var length=NUM.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,56).x+text.length()*1.5
		var fit=minf(1.,452./length)
		var x=270-length*fit*.5
		for i in text.length():
			var ch=text[i]
			var w=NUM.get_string_size(ch,HORIZONTAL_ALIGNMENT_LEFT,-1,56).x+1.5
			var local=age-.018*i
			var offset=age-(.094+(x+w*fit*.5-16)/508.*.62)
			var wave=(exp(-pow(offset*10.,2.))-.37*exp(-pow((offset-.11)*13.,2.)))*(.13 if result_tier==0 else .68+result_tier*.18)
			var scale_up=clampf(1.-pow(1.-clampf(local*6.,0.,1.),3.),.02,1.)
			var y=475+(1.-scale_up)*14*motion-wave*17*motion
			draw_set_transform(Vector2(x+w*fit*.5,y),-.08*wave*motion,Vector2(scale_up,scale_up*(1.+.12*wave*motion))*fit)
			label(ch,-w/2.,4,w,56,INK,NUM)
			label(ch,-w/2.,0,w,56,GOLD.lerp(Color.WHITE,clampf(.45+wave,0.,1.)),NUM)
			normal()
			x+=w*fit
	elif phase=="score" and beat:
		caption=beat.name+"   "+beat.get("add","")
		if beat.get("count",1)>1:caption+="   ·   合并播放 %d 步"%beat["count"]
		var a=time-pulse_time
		var fraction=clampf((a-.024)/maxf(.035,minf(.13,(next_step-pulse_time)*.82)),0.,1.)
		var punch=.11*exp(-13.*a)*sin(a*28.)*motion
		var chips_y=-punch*32. if beat.a!=previous_beat.a else 0.
		var mult_y=-punch*47. if beat.b!=previous_beat.b else 0.
		label(rolled(previous_beat.a,beat.left,beat.a,fraction),64,477+chips_y,179,36,BLUE,NUM,HORIZONTAL_ALIGNMENT_RIGHT)
		label("×",250,477,40,28,GOLD,latin)
		label(rolled(previous_beat.b,beat.right,beat.b,fraction),297,477+mult_y,179,36,Color("ffad85"),NUM,HORIZONTAL_ALIGNMENT_LEFT)
	elif preview:
		var title=meta.hands[int(preview.h)][0]
		label(title,35,467,158,26,CREAM,big,HORIZONTAL_ALIGNMENT_LEFT)
		label("明细 ›",35,509,120,17,GOLD,small,HORIZONTAL_ALIGNMENT_LEFT)
		var chips=preview.steps[-1].left
		var mult=preview.steps[-1].right
		var result=preview.total
		if NUM.get_string_size(result,HORIZONTAL_ALIGNMENT_LEFT,-1,36).x+NUM.get_string_size(mult+chips,HORIZONTAL_ALIGNMENT_LEFT,-1,29).x<206:
			var right=500
			for part in [[result,36,GOLD,NUM],["=",21,LIGHT,latin],[mult,29,Color("ffb38a"),NUM],["×",21,LIGHT,latin],[chips,29,BLUE,NUM]]:
				var span=part[3].get_string_size(part[0],HORIZONTAL_ALIGNMENT_LEFT,-1,part[1]).x
				right-=span
				label(part[0],right-1,468,span+2,part[1],part[2],part[3])
				right-=14
		else:
			label(chips,157,453,140,21,BLUE,NUM,HORIZONTAL_ALIGNMENT_RIGHT)
			label("×",298,453,30,17,LIGHT,latin)
			label(mult,333,453,170,21,Color("ffb38a"),NUM,HORIZONTAL_ALIGNMENT_LEFT)
			label(result,179,482,325,28,GOLD,NUM,HORIZONTAL_ALIGNMENT_RIGHT)
		if preview.err:caption=preview.err
		elif g.score+preview.points>=g.goal:caption="本手可达标   ·   潮能 +%d"%preview.gain
		else:caption="距目标还差 %s   ·   潮能 +%d"%[remaining,preview.gain]
	else:
		var head="选择手牌"
		if state.practice and g.round==0:head="计分演示  ·  不保存"
		elif state.hazard:head=state.hazard[1]
		label(head,36,470,468,28,CREAM)
		caption="每手可出 1～5 张牌"
		if str(state.practice)=="high" and g.round==0:caption="弃两张 10 和一张 7；选三张 5 与两张 K，乘风出牌"
		elif str(state.practice)=="single" and g.round==0:caption="选一张 5 出牌，查看普通得分"
		elif str(state.practice)=="long" and g.round==0:caption="只出黑桃 2，让手中九张 K 连续触发"
		elif state.hazard:caption=state.hazard[2]
		elif g.round==0 and g.leg==0 and g.seed=="LUNA10":caption="试试三张 5 和两张 K，组成葫芦"
		elif state.last:caption="上手复盘 ›   "+meta.hands[int(state.last.h)][0]+"    ·    "+state.last.total
	if preview and phase=="idle":label(caption,141,509,363,18,CREAM,small,HORIZONTAL_ALIGNMENT_RIGHT)
	else:label(caption,31,525,478,17,CREAM,small)

func draw_deck():
	label("手牌  %d / 5"%selection.size(),17,575,108,17,LIGHT,small,HORIZONTAL_ALIGNMENT_LEFT)
	if selection and phase=="idle":label("清空",124,575,55,16,GOLD)
	if g.scrolls:label("航令 ×%d"%g.scrolls.size(),191,575,90,16,MINT)
	if state.hazard:label(state.hazard[1],280,575,69,16,Color("ffbb97"))
	symbol("sort",Vector2(398,575),20,GOLD)
	label("按花色排列" if prefs.sort=="rank" else "按点数排列",410,575,115,16,GOLD)
	for id in cards:
		if id not in selection:draw_card(id)
	for id in selection:
		if cards.has(id):draw_card(id)

func draw_card(id):
	var c=cards[id]
	var card=g.deck[id]
	var selected=id in selection
	var age=time-c.born
	if age<0:return
	var hit=time-c.hit
	var recoil=sin(hit*24.)*exp(-hit*9.)*motion
	var turn=clampf(age/.33,0.,1.)
	var fly=pow(1.-turn,3.)*motion
	var lift=c.lift
	var offset=(c.p.x-270)/260.
	var tap=exp(-13.*(time-c.tapped))*sin(23.*(time-c.tapped))*motion
	var position_on_table=c.p+Vector2(84*fly,-13*lift-11*recoil-6*tap-59*fly)
	var angle=(offset*(.019+.022*lift)+tap*.065*offset+recoil*.073*sign(offset)-fly*.21)*motion
	var flip=1.-motion*(1.-abs(cos(turn*PI)))
	var squeeze=1.-.055*tap+.087*recoil+.025*lift
	if hovered==id and phase=="idle" and not menu_open:
		var cursor=(get_local_mouse_position()-c.p)/65.
		angle+=clampf(cursor.x,-1.,1.)*.05*lift*motion
	var fade=1.
	if phase in ["discard","collect"] and selected:
		var away=clampf(((time-since)*speed-.046*selection.find(id))/.31,0.,1.)
		if away>=1.:return
		position_on_table+=Vector2(-170*away*away,-sin(PI*away)*35-86*away*away)*motion
		angle-=.39*away*motion
		squeeze*=1.-.98*pow(away,3.)
	elif phase!="idle" and not selected:fade=.56
	elif selection.size()>=5 and not selected:fade=.76
	var w=c.w
	var left=-w*.5
	var r=Rect2(left,-63,w,126)
	draw_set_transform(position_on_table,angle,Vector2(squeeze*maxf(flip,.03),squeeze))
	var f=int(card.foil)
	var ink=RED if card.s in [1.,3.] else DARK
	var col=[Color("fcf2d7"),Color("d5e4ed"),Color("ffe4a3"),Color("e1f8ed"),Color("e9faff"),Color("b4eae8"),Color("ffcab0")][f]
	var edge=GOLD if selected else Color("efe3c6")
	var accent=Color("c8ae84") if f==0 else [GOLD,HAIR,Color("be883f"),Color("68aabb"),BLUE,Color("248c93"),RED][f]
	box(Rect2(r.position+Vector2(0,6+4*lift),r.size),Color("010d1b78"),Color.TRANSPARENT,12)
	box(Rect2(r.position+Vector2(0,4),r.size),Color("c9b994") if not selected else Color("d89246"),Color.TRANSPARENT,10)
	box(r,col,edge,10,2)
	if turn<.5 and motion>.5:
		box(r.grow(-3),DARK,GOLD,8,2)
		symbol("compass",Vector2.ZERO,53,GOLD)
		normal()
		return
	box(r.grow(-5),Color.TRANSPARENT,accent,7)
	var rank=rank_of(card.r)
	label(rank,left+10,-37,rank_width(rank,w),34,ink,NUM)
	pip(card.s,Vector2(left+24,-8),20,ink)
	pip(card.s,Vector2(13,14),55,ink)
	if card.r>=11:symbol("crown",Vector2(13,-22),22,accent)
	elif f==0:jewel(Vector2(w*.5-21,-42),4,accent)
	if f:
		label(meta.foils[f][0],left+8,45,w-16,12,ink,small,HORIZONTAL_ALIGNMENT_LEFT)
		var sweep=fmod(time*.63+id*.073,2.8)
		if sweep<1. and not prefs.calm:
			var y=-52+sweep*90.
			draw_colored_polygon(PackedVector2Array([Vector2(left+6,y+11),Vector2(-left-6,y-7),Vector2(-left-6,y+8),Vector2(left+6,y+22)]),Color(1,1,1,.27))
		glint(Vector2(w*.5-20,-41),7+2*sin(time*4+id)*motion,accent)
	if card.get("mark",0) or card.get("temper",0):
		var descr=meta.tempers[int(card.get("temper",0))][0] if card.get("temper") else ""
		if card.get("mark"):descr+=meta.marks[int(card.mark)][0]
		label(descr,left+34,46,w-41,11,ink)
	if selected:
		var scoring = is_scoring_card(id)
		draw_circle(Vector2(-left-11,-51),11,GOLD if scoring else BLUE,true,-1.,true)
		if scoring:
			rule(Vector2(-left-16,-51),Vector2(-left-12,-47),INK,2.)
			rule(Vector2(-left-12,-47),Vector2(-left-5,-55),INK,2.)
		else:rule(Vector2(-left-16,-51),Vector2(-left-6,-51),INK,2.)
	if fade<1.:box(r,Color(INK,1.-fade),Color.TRANSPARENT,10)
	if hit<.33:
		draw_arc(Vector2(13,14),24+hit*83.,0.,TAU,42,Color(GOLD,1.-hit/.33),3.,true)
	normal()

func is_scoring_card(id):
	if not preview:return true
	for scoring_id in preview.scoring:
		if int(scoring_id)==int(id):return true
	return false

func rank_width(rank,w):
	return minf(w*.52,46. if rank=="10" else 31.)

func card_at(p):
	for id in cards:
		var c=cards[id]
		if Rect2(c.target-Vector2(c.w*.5,65+11*c.lift),Vector2(c.w,130+11*c.lift)).has_point(p):return id
	return -1

func _gui_input(event):
	if not g or menu_open:return
	last_input=time
	if event is InputEventMouseMotion:
		hovered=card_at(event.position)
	if not (event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed):return
	var p=event.position
	var x=p.x
	var y=p.y
	if phase!="idle":return
	if y<65:
		if rules.dev() and x>=182 and x<246:
			if state.practice:start_session(false)
			else:pages.open("dev_home")
		else:
			var cutoff=[271,351,431] if not rules.dev() else [314,384,454]
			pages.open("settings" if x<180 or x>cutoff[2] else ("journal" if x<cutoff[0] else ("hands" if x<cutoff[1] else "map")))
	elif y<289:
		pages.open("tide" if x>376 and y<128 else ("deck" if y>228 and x>396 else "map"))
	elif y<374:
		var i=int((x-91)/(432./state.slots))
		if x>=91 and i<g.items.size():
			gear_time[g.items[i]]=time
			fx.pulse({"source":g.items[i]},i)
			pages.open("gear",i)
		else:pages.open("tools")
	elif y<423:
		if x>359:flip_boost()
		else:pages.open("tide")
	elif y<551:pages.open("breakdown" if preview else ("review" if state.last else "hands"))
	elif y<596:
		if x>370:
			command("pref",["sort","suit" if prefs.sort=="rank" else "rank"])
			fx.play("cardFan1",-12.,1.2)
		elif x<184:
			selection.clear()
			peek()
			fx.play("cardPlace2",-7.)
		elif x<279 and g.scrolls:pages.open("scroll")
		else:pages.open("map")
	elif y<891:
		var id=card_at(p)
		if id>=0:pick(id)


func _unhandled_key_input(event):
	if not g or not event.pressed or event.echo:return
	last_input=time
	if event.keycode==KEY_ESCAPE:
		if menu_open:pages.back()
		elif phase!="idle":skip()
		else:pages.open("settings")
		return
	if menu_open:return
	if phase!="idle":
		if event.keycode==KEY_SPACE:skip()
		return
	match event.keycode:
		KEY_ENTER,KEY_SPACE:submit("play")
		KEY_BACKSPACE,KEY_D:submit("discard")
		KEY_B:flip_boost()
		KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7,KEY_8,KEY_9,KEY_0:
			var i=(event.keycode-KEY_1+10)%10
			if i<layout.size():pick(int(layout[i]))

func verify():
	await preload("res://check.gd").new().run(self)
