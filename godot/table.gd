extends "res://paint.gd"

const Impact = preload("res://impact.gd")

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
var banked = false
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
var motion = 1.
var queued_demo = []
var quitting = false
var visual_beats = []
var previous_beat = {}
var wave_energy = 0.0
var wave_target = 0.0
var thunder_at = -99.0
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
	cards[id].born=minf(time-.33,cards[id].born)
	cards[id].voice=true
	cards[id].tapped = time
	peek()

func flip_boost():
	if g.tide<3 or g.hazard=="silence":
		pages.open("tide")
		return
	boost=not boost
	fx.play("splash_07",-10.,1.34 if boost else .97)
	peek()

func sorted_hand(game):
	var ids=game.hand.duplicate()
	ids.sort_custom(func(i,j):
		var a=game.deck[int(i)]
		var b=game.deck[int(j)]
		if prefs.sort=="rank": return a.r>b.r if a.r!=b.r else a.s<b.s
		return a.s<b.s if a.s!=b.s else a.r>b.r)
	return ids

func hand_position(i,cols):
	return Vector2(11+518./cols*(i%cols+.5),673+142*floori(float(i)/cols))

func arrange():
	layout=sorted_hand(g)
	var cols=maxi(4,ceili(layout.size()*.5))
	var next={}
	var order=0
	for i in layout.size():
		var id = int(layout[i])
		var target=hand_position(i,cols)
		var c = cards.get(id)
		if not c:
			c={"born":time+.039*order*motion,"p":target,"lift":0.,"vel":0.,"hit":-10.,"tapped":-10.,"voice":false}
			order+=1
		c.target = target
		c.w = 518./cols-10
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
		if after.g.status in ["won","victory"]:result_tier=maxi(1,result_tier)
		banked=false
		if prefs.fast or prefs.calm:
			fx.reward(result_tier)
			finish()
			return
		stage_cards()
		next_step=time+Impact.THROW+Impact.STAGGER*(selection.size()-1)
		fx.play("cardShove2",-10.,.21/(next_step-time))
	else:
		phase="discard"
		step_index=0
		next_step=time
		fx.play("cardFan1",-11.,1.12)
		if prefs.calm:finish()
		else:fx.play("riffle",-8.,1.05)

func stage_cards():
	var reserve=0
	for id in layout:
		var c=cards[int(id)]
		var i=selection.find(int(id))
		var played=i>=0
		c.seat=Impact.seat(i if played else reserve,selection.size() if played else layout.size()-selection.size(),c.w,played)
		if not played:reserve+=1
		c.born=minf(c.born,time-.33)
		c.voice=true

func retained_id(id):
	# Breaking cards renumbers every later card in the deck.
	var next_id=id
	if hand:
		for broken in hand.extras.broken:
			if broken<id:next_id-=1
	return next_id

func return_cards():
	# Fly directly into the sorted replacement hand.
	var ids=sorted_hand(after.g)
	var cols=maxi(4,ceili(ids.size()*.5))
	for id in cards:
		if id in selection:continue
		var i=ids.find(retained_id(id))
		if i<0:continue
		var c=cards[id]
		c.target=hand_position(i,cols)
		c.p=c.target

func skip():
	if phase=="idle":return
	wave_energy=0.
	fx.play("cardPlace2",-8.)
	finish()

func finish():
	var kept={}
	for id in cards:
		if id in selection:continue
		var c=cards[id]
		kept[retained_id(id)]=c
		c.erase("seat")
		c.hit=-10.
	cards=kept
	apply_state(after)
	after={}
	visual_beats.clear()
	previous_beat={}
	banked=false
	burst_time=-9.
	pulse_time=-9.
	digits_time=-9.
	wave_target=0.0
	thunder_at=-99.
	gear_time.clear()
	surf.set_shader_parameter("impact",0.)
	ship.modulate=Color.WHITE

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
	var surge=float(beat.b)/maxf(1.,float(previous_beat.b))
	if thunder_at<0. and ratio>=4.:
		thunder_at=time
		fx.thunder()
	var gear=src and src in g.items
	var special=beat.name in ["五件齐鸣","破浪","雷鸣炮","乘风"]
	if id!=null and cards.has(int(id)):
		cards[int(id)].hit=time
	if gear:gear_time[src]=time
	if special:
		for k in g.items:gear_time[k]=time
		burst_time=time
	# Card runs accelerate. Let a big multiplier hang before the next hit.
	var rapid=hand.steps.size()>=50
	var wait=lerpf(.184,.116,minf(1.,step_index/8.))
	if step_index==0:wait=.194
	elif special:wait=.232
	elif gear:wait=.174 if beat.get("retrigger") else .206
	elif id==null:wait=.158
	if rapid and step_index>0 and not special:wait=.081
	if surge>=2. and not rapid:wait+=.045
	fx.pulse(beat,step_index,rapid)
	step_index+=1
	next_step=time+wait

func advance_score():
	if phase=="score" and time>=next_step:
		if step_index<visual_beats.size():
			strike()
		else:
			phase="windup"
			since=time
			next_step=time+.09+.018*result_tier
	elif phase=="windup" and time>=next_step:
		phase="crest"
		digits_time=time
		burst_time=time
		if result_tier>0:wave_target=maxf(wave_target,.37+result_tier*.19)
		fx.reward(result_tier)
	elif phase=="crest" and time-digits_time>.36+.135*result_tier:
		phase="collect"
		since=time
		return_cards()
		fx.play("cardFan1",-15.,1.25)
	elif phase=="collect":
		if not banked and time-since>=Impact.BANK:
			banked=true
			fx.deposit(result_tier)
		if time-since>.39:finish()
	elif phase=="discard":
		if step_index<selection.size() and time>=next_step:
			fx.slide(1.12-.08*step_index,-12.)
			step_index+=1
			next_step=time+.038
		if time-since>.285+.038*(selection.size()-1):finish()

func rolled(before,after_text,value,fraction):
	if before==value or fraction>=.99:return after_text
	if floorf(before)!=before or floorf(value)!=value or absf(value-before)<4.:return after_text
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
		if g.status=="play" and time>c.born+.105 and not c.voice:
			c.voice=true
			fx.slide(.91+float(layout.find(id))*.037,-17.)
	advance_score()
	var t=display_clock*motion
	var sea_energy=wave_energy if not prefs.calm else 0.0
	var roll=2.0+sea_energy*6.5
	var shock=exp(-10.*(time-thunder_at))
	ship.position=Vector2(16+sin(t*1.22)*roll,63+sin(t*2.1)*roll-sea_energy*6.-shock*8.)
	ship.rotation=(.015+sea_energy*.045)*sin(t*1.68-.6)-shock*.05
	ship.modulate=Color(1.+.35*shock,1.+.46*shock,1.+.68*shock)
	ocean.set_shader_parameter("clock",t)
	ocean.set_shader_parameter("swell",sea_energy)
	ocean.set_shader_parameter("front",.5+.35*sin(t*1.45))
	surf.set_shader_parameter("clock",t)
	var age=time-burst_time
	var impact=clampf(1.-(time-digits_time)/.45,0.,1.)
	surf.set_shader_parameter("impact",impact)
	surf.set_shader_parameter("strength",.34+.22*result_tier)
	surf.set_shader_parameter("front",-.15+1.28*clampf(age/.79,0.,1.))
	surf.set_shader_parameter("swell",(clampf(1.6-age,0.,1.)*.64+sea_energy*.32)*motion if result_tier>0 or phase=="score" else 0.)
	surf.set_shader_parameter("quiet",0.18 if phase=="idle" else 0.60+sea_energy*.4)
	surf.set_shader_parameter("gold",1. if g.wave>=3 or (result_tier>0 and phase in ["crest","collect"]) else 0.)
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
	draw_tools()
	if phase=="score" and beat:
		var src=beat.get("source")
		if src and src in g.items:
			var mult=beat.b!=previous_beat.b
			var pos=gear_center(g.items.find(src))+Vector2(0,27)
			var target=Vector2(322 if mult else 218,456)
			Impact.wake(self,pos,target,Vector2(pos.x,423),(time-pulse_time)/.16,Impact.MULT if mult else BLUE)
	draw_score()
	draw_deck()
	if phase=="collect":
		Impact.wake(self,Vector2(270,449),Vector2(68,183),Vector2(38,361),(time-since)/.297,GOLD)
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
	var glow=0.
	if phase=="collect" and banked:
		var a=time-since-Impact.BANK
		glow=clampf(1.-a/.21,0.,1.)
		var u=1.-pow(1.-clampf(a/.145,0.,1.),3.)
		text=rolled(g.score,after.score,after.g.score,u)
		bar=lerpf(bar,clampf(after.g.score/g.goal,0.,1.),u)
	var wide=clampf(NUM.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,43).x,30.,153.)
	draw_set_transform(Vector2(33,171),0.,Vector2(1.,1.+.23*glow*glow))
	label(text,0,0,wide+2,43,CREAM.lerp(GOLD,glow),NUM)
	normal()
	label("/ "+state.goal,43+wide,176,251-wide,18,CREAM,latin,HORIZONTAL_ALIGNMENT_LEFT)
	box(Rect2(35,201,235,7),Color("325061"),Color.TRANSPARENT,3)
	if bar>0:box(Rect2(35,201,235*bar,7),GOLD if glow>0. and result_tier>0 else MINT,Color.TRANSPARENT,3)
	if glow>0.:glint(Vector2(35+235*bar,204),11.*glow,CREAM)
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
			if a<.33 and not prefs.calm:
				Impact.sparks(self,Vector2(0,-17),a,color,7,32.)
				draw_rect(r.grow(2),Color(GOLD,1.-a/.33),false,2.,true)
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
	if phase in ["crest","collect"]:
		caption="本手得分  ·  "+meta.hands[int(hand.h)][0]
		if hand.crest:caption+="  ·  破浪"
		Impact.total(self,hand.total,time-digits_time,result_tier)
	elif phase in ["score","windup"]:
		var current=beat if beat else visual_beats[0]
		var prev=previous_beat if previous_beat else current
		caption=current.name+"   "+current.get("add","")
		if current.get("count",1)>1:caption+="   ·   合并播放 %d 步"%current["count"]
		var a=time-pulse_time
		var wind=clampf((time-since)/(next_step-since),0.,1.) if phase=="windup" else 0.
		var fraction=clampf(a/.066,0.,1.)
		var left=rolled(prev.a,current.left,current.a,fraction)
		var right=rolled(prev.b,current.right,current.b,fraction)
		Impact.factor(self,left,-1,step_index==1 or current.a!=prev.a,a,wind)
		Impact.factor(self,right,1,step_index==1 or current.b!=prev.b,a,wind)
		label("×",250,475,40,roundi(31+10*wind),GOLD,NUM)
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

func draw_hand_header():
	label("手牌  %d / 5"%selection.size(),17,575,108,17,LIGHT,small,HORIZONTAL_ALIGNMENT_LEFT)
	if selection and phase=="idle":label("清空",124,575,55,16,GOLD)
	if g.scrolls:label("航令 ×%d"%g.scrolls.size(),191,575,90,16,MINT)
	if state.hazard:label(state.hazard[1],280,575,69,16,Color("ffbb97"))
	symbol("sort",Vector2(398,575),20,GOLD)
	label("按花色排列" if prefs.sort=="rank" else "按点数排列",410,575,115,16,GOLD)

func draw_deck():
	if phase in ["idle","discard"]:draw_hand_header()
	var active=-1
	if phase=="score" and beat.get("id")!=null:active=int(beat.id)
	for id in cards:
		if id!=active and id not in selection:draw_card(id)
	for id in selection:
		if id!=active and cards.has(id):draw_card(id)
	if cards.has(active):
		draw_card(active)
		draw_gain(cards[active].seat,active in selection)

func draw_gain(seat,played):
	var age=time-pulse_time
	var tint=Impact.MULT if beat.b!=previous_beat.b else BLUE
	var origin=seat.origin-Vector2(0,63.*seat.get_scale().y)
	var rise=1.-pow(1.-minf(1.,age/.15),3.)
	var p=origin-Vector2(0,30.+16.*rise)
	if not played:p.y=778.-9.*rise
	p.x=clampf(p.x,44.,496.)
	Impact.sparks(self,origin,age,tint,6,41. if played else 23.)
	var delta=beat.get("add","")
	var font_size=25 if played else 19
	label(delta,p.x-40,p.y+2,80,font_size,INK,NUM)
	label(delta,p.x-40,p.y,80,font_size,tint,NUM)

func draw_card(id):
	var c=cards[id]
	var card=g.deck[id]
	var selected=id in selection
	var age=time-c.born
	if age<0:return
	var hit=time-c.hit
	var turn=clampf(age/.33,0.,1.)
	var fly=pow(1.-turn,3.)*motion
	var lift=c.lift
	var offset=(c.p.x-270)/260.
	var tap=exp(-14.*(time-c.tapped))*sin(32.*(time-c.tapped))*motion
	var position_on_table=c.p+Vector2(84*fly,-13*lift-11*tap*(1. if selected else -.55)-59*fly)
	var angle=(offset*(.019+.022*lift)+tap*.065*offset-fly*.21)*motion
	var flip=1.-motion*(1.-abs(cos(turn*PI)))
	var squeeze=1.+.046*tap+.025*lift
	if hovered==id and phase=="idle" and not menu_open:
		var cursor=(get_local_mouse_position()-c.p)/65.
		angle+=clampf(cursor.x,-1.,1.)*.05*lift*motion
	var fade=1.
	var shadow=6.+4.*lift
	var staged=c.has("seat")
	if phase=="discard" and selected:
		var away=clampf(((time-since)-.038*selection.find(id))/.28,0.,1.)
		if away>=1.:return
		position_on_table+=Vector2(36*sin(PI*away)-630*away*away,-sin(PI*away)*38-28*away)*motion
		angle-=.43*away*motion
		squeeze*=1.-.48*away*away
	elif staged:
		var leave=time-since if phase=="collect" else 0.
		var flight=time-since if phase=="score" else 1.
		var rest=Transform2D(angle,Vector2.ONE*squeeze,0.,position_on_table)
		var pose=Impact.pose(rest,c.seat,flight,selection.find(id),hit,leave)
		shadow+=clampf((c.seat.origin.y-pose.origin.y)*.4,0.,14.) if selected else 0.
		position_on_table=pose.origin
		angle=pose.get_rotation()
		squeeze=pose.get_scale().y
		flip=pose.get_scale().x/squeeze
		if not selected:
			if leave<.18 and hit>.22:fade=.68
		elif not is_scoring_card(id):fade=.78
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
	box(Rect2(r.position+Vector2(0,shadow),r.size),Color("010d1b78"),Color.TRANSPARENT,12)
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
	if staged and hit<.22:
		Impact.card_hit(self,hit,w,GOLD)
	elif selected and not prefs.calm and phase=="idle" and time-c.tapped<.16:
		var u=(time-c.tapped)/.16
		var p=Vector2(left+9+(w-18)*u,58)
		rule(p-Vector2(minf(35.,(w-18)*u),0),p,Color(GOLD,1.-u),3.)
		glint(p,7.*sin(PI*u),CREAM)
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
