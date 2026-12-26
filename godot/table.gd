extends "res://paint.gd"

const Impact = preload("res://impact.gd")

var platform = preload("res://platform.gd").new()
var rules = preload("res://rules.gd").new()
var external_rules = null
var external_state = null
var paused_by_host := false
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
var hover_zone = ""
var keyboard_focus = false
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
var particles = []
var rings = []
var bolts = []
var crescents = []
var shockwaves = []
var float_tags = []
var shake_trauma = 0.0
var shake_pos = Vector2.ZERO
var shake_vel = Vector2.ZERO
var flash_alpha = 0.0
var flash_color = Color.WHITE
var vignette_level = 0.0
var bloom_level = 0.0
var bloom_tint = Vector3(0.75, 0.96, 1.0)
var score_heat = 0.0
var target_heat = 0.0
var peak_heat = 0.0
var wave_mult_scale = 0.0
var target_mult_scale = 0.0
var max_observed_heat = 0.0
var max_observed_trauma = 0.0
var milestone_level = 0
var goal_broken = false
var goal_break_time = -9.0
var clear_flash_time = -9.0
var hand_clears = false
var hitstop_until = -9.0
var secondary_fired = false
var aftershock_time = -9.0
var spray_accum = 0.0
var current_surge = 1.0
var fx_rng_seed = 1
const MAX_PARTICLES = 180
const SCORE_BAND = Rect2(16,428,508,122)
const GUIDE_BTN = Rect2(386,124,122,32)
const GUIDE_OPEN_BTN = Rect2(396,436,56,24)
const GUIDE_SKIP_BTN = Rect2(458,436,54,24)
const LUNA_OPENING = [3,16,29,11,24]

var stage_bleed := {"left": 0.0, "top": 0.0, "right": 0.0, "bottom": 0.0}
var ly_banner_top := 65.0
var ly_banner_h := 222.0
var ly_banner_bot := 287.0
var ly_port_y := 96.0
var ly_leg_y := 129.0
var ly_wave_rect := Rect2(386,79,122,38)
var ly_guide_btn := Rect2(386,124,122,32)
var ly_score_num_y := 171.0
var ly_bar_y := 201.0
var ly_stats_y := 239.0
var ly_stats_h := 40.0
var ly_ocean_y := 181.0
var ly_ocean_h := 106.0
var ly_gear_y := 333.0
var ly_divider_y := 371.0
var ly_wind_y := 398.0
var ly_boost_rect := Rect2(364,379,160,39)
var ly_score_top := 428.0
var ly_score_h := 122.0
var ly_score_bot := 550.0
var ly_score_center := 474.0
var ly_score_band := Rect2(16,428,508,122)
var ly_guide_open_btn := Rect2(396,436,56,24)
var ly_guide_skip_btn := Rect2(458,436,54,24)
var ly_hand_btn_y := 561.0
var ly_hand_hdr_y := 575.0
var ly_card_y0 := 673.0
var ly_card_step := 142.0
var ly_card_y1 := 815.0
var ly_played_y := 682.0
var ly_reserve_y := 838.0
var ly_action_y := 885.0

func score_center() -> Vector2:
	return Vector2(270.0, ly_score_center)

func set_stage_bleed(left: float, top: float, right: float, bottom: float) -> void:
	stage_bleed = {"left": left, "top": top, "right": right, "bottom": bottom}
	if pages != null and pages.visible:
		pages.relayout()

func set_stage_height(h: float) -> void:
	stage_height = clampf(h, 815.0, 1100.0)
	size = Vector2(540.0, stage_height)
	if stage_height <= 960.0:
		var c := clampf((960.0 - stage_height) / 145.0, 0.0, 1.0)
		ly_banner_top = lerpf(65.0, 58.0, c)
		ly_banner_h = lerpf(222.0, 170.0, c)
		ly_banner_bot = ly_banner_top + ly_banner_h
		ly_port_y = ly_banner_top + lerpf(31.0, 22.0, c)
		ly_leg_y = ly_banner_top + lerpf(64.0, 48.0, c)
		ly_wave_rect = Rect2(386.0, ly_banner_top + lerpf(14.0, 8.0, c), 122.0, lerpf(38.0, 34.0, c))
		ly_guide_btn = Rect2(386.0, ly_banner_top + lerpf(59.0, 46.0, c), 122.0, lerpf(32.0, 28.0, c))
		ly_stats_h = lerpf(40.0, 36.0, c)
		ly_stats_y = ly_banner_bot - lerpf(48.0, 42.0, c)
		ly_bar_y = ly_stats_y - lerpf(38.0, 17.0, c)
		ly_score_num_y = ly_bar_y - lerpf(30.0, 26.0, c)
		ly_ocean_y = ly_banner_top + ly_banner_h * (116.0 / 222.0)
		ly_ocean_h = ly_banner_bot - ly_ocean_y
		ly_gear_y = ly_banner_bot + lerpf(46.0, 35.0, c)
		ly_divider_y = ly_gear_y + lerpf(38.0, 34.0, c)
		ly_wind_y = ly_gear_y + lerpf(65.0, 56.0, c)
		ly_score_top = ly_wind_y + lerpf(30.0, 24.0, c)
		ly_score_h = lerpf(122.0, 102.0, c)
		ly_score_bot = ly_score_top + ly_score_h
		ly_hand_btn_y = ly_score_bot + lerpf(11.0, 6.0, c)
		ly_card_y0 = ly_score_bot + lerpf(123.0, 109.0, c)
		ly_card_step = lerpf(142.0, 122.0, c)
		ly_card_y1 = ly_card_y0 + ly_card_step
	else:
		var ex := stage_height - 960.0
		ly_banner_top = 65.0
		ly_banner_h = 222.0 + ex * 0.35
		ly_banner_bot = ly_banner_top + ly_banner_h
		ly_port_y = ly_banner_top + 31.0 + ex * 0.04
		ly_leg_y = ly_banner_top + 64.0 + ex * 0.06
		ly_wave_rect = Rect2(386.0, ly_banner_top + 14.0 + ex * 0.04, 122.0, 38.0)
		ly_guide_btn = Rect2(386.0, ly_banner_top + 59.0 + ex * 0.05, 122.0, 32.0)
		ly_stats_h = 40.0
		ly_stats_y = ly_banner_bot - 48.0
		ly_bar_y = ly_stats_y - 38.0 - ex * 0.08
		ly_score_num_y = ly_bar_y - 30.0
		ly_ocean_y = ly_banner_top + ly_banner_h * (116.0 / 222.0)
		ly_ocean_h = ly_banner_bot - ly_ocean_y
		ly_gear_y = ly_banner_bot + 46.0 + ex * 0.07
		ly_divider_y = ly_gear_y + 38.0 + ex * 0.03
		ly_wind_y = ly_gear_y + 65.0 + ex * 0.06
		ly_score_top = ly_wind_y + 30.0 + ex * 0.05
		ly_score_h = 122.0 + ex * 0.15
		ly_score_bot = ly_score_top + ly_score_h
		ly_hand_btn_y = ly_score_bot + 11.0 + ex * 0.04
		ly_card_y0 = ly_score_bot + 123.0 + ex * 0.12
		ly_card_step = 142.0 + ex * 0.10
		ly_card_y1 = ly_card_y0 + ly_card_step
	ly_boost_rect = Rect2(364.0, ly_wind_y - 19.0, 160.0, 39.0)
	ly_score_center = ly_score_top + ly_score_h * (46.0 / 122.0)
	ly_score_band = Rect2(16.0, ly_score_top, 508.0, ly_score_h)
	ly_guide_open_btn = Rect2(396.0, ly_score_top + round(ly_score_h * (8.0 / 122.0)), 56.0, 24.0)
	ly_guide_skip_btn = Rect2(458.0, ly_score_top + round(ly_score_h * (8.0 / 122.0)), 54.0, 24.0)
	ly_hand_hdr_y = ly_hand_btn_y + 14.0
	ly_played_y = ly_card_y0 + 9.0
	ly_reserve_y = ly_card_y1 + 23.0
	ly_action_y = stage_height - 75.0
	var frame := Rect2(16.0, ly_banner_top, 508.0, ly_banner_h)
	if sky: set_bg_bounds(sky, frame)
	if ship:
		ship.position = frame.position
		ship.size = frame.size
		ship.pivot_offset = Vector2(380.0, ly_banner_h * (164.0 / 222.0))
	if ocean_rect: set_bg_bounds(ocean_rect, Rect2(16.0, ly_ocean_y, 508.0, ly_ocean_h))
	if shade: set_bg_bounds(shade, frame)
	if surf_rect: set_bg_bounds(surf_rect, ly_score_band)
	if vfx_add: vfx_add.size = Vector2(540.0, stage_height)
	if shock_rect: shock_rect.size = Vector2(540.0, stage_height)
	for i in commands.size():
		commands[i].position.y = ly_action_y
	if g != null:
		arrange()
		if phase == "idle":
			for id in cards:
				cards[id].p = cards[id].target
	if pages != null and pages.visible:
		pages.relayout()
	queue_redraw()

func guide_active() -> bool:
	return g!=null and prefs!=null and bool(prefs.get("guide",false)) and not state.get("practice",false) and g.status=="play" and int(g.leg)<=2

func is_guide_card(id) -> bool:
	return guide_active() and phase=="idle" and int(g.leg)==0 and int(g.round)==0 and g.seed=="LUNA10" and int(id) in LUNA_OPENING and int(id) not in selection

func guide_boost_ready() -> bool:
	return guide_active() and phase=="idle" and int(g.tide)>=3 and not boost and g.hazard!="silence"

func guide_play_ready() -> bool:
	return guide_active() and phase=="idle" and preview!=null and not preview.err and g.score+preview.points>=g.goal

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
		action.position=Vector2(262 if i else 43,ly_action_y)
		action.custom_minimum_size=Vector2(234 if i else 195,75)
		action.pressed.connect(table_action.bind(i))
		commands.append(action)
		add_child(action)
	setup_vfx_overlays(draw_vfx_add, draw_score_fg)
	add_child(pages)
	var options = OS.get_cmdline_user_args()
	demo = rules.dev() and "--demo" in options
	smoke = "--smoke" in options
	if not demo and not OS.has_feature("web") and DisplayServer.get_name()!="headless":
		var area=DisplayServer.screen_get_usable_rect()
		var factor=minf(1.,(area.size.y-64.)/960.)
		get_window().size=Vector2i(540*factor,960*factor)
		get_window().position=area.get_center()-get_window().size/2
	if external_rules != null:
		rules = external_rules
	else:
		rules.testing = demo or smoke
		if not rules.start():
			show_error("未找到规则程序。请使用完整的应用，或为编辑器安装 Node.js。")
			return
	if platform.requires_gesture_for_audio():
		fx.require_gesture()
	if platform.embedded_stage():
		set_embedded_stage(true)
	if external_state != null:
		meta = external_state.meta
		apply_state(external_state)
	else:
		start_session("high" if demo else false)
	if not OS.has_feature("web") and platform.allow_quit():get_tree().auto_accept_quit=false
	if demo:
		# End the recorded take with a short fade and let the mixer drain.
		create_tween().tween_interval(11.25).finished.connect(fx.fade_out)
		queued_demo = [[.87,"pick",34],[1.1,"pick",31],[1.31,"pick",21],[1.75,"discard"],[2.85,"pick",3],[3.07,"pick",16],[3.29,"pick",29],[3.52,"pick",11],[3.76,"pick",24],[4.12,"boost"],[4.70,"play"]]
	if stage_height != 960.0: set_stage_height(stage_height)
	if smoke: call_deferred("verify")

func show_error(message):
	platform.show_error(self, small, message)

func _notification(what):
	if what==NOTIFICATION_WM_CLOSE_REQUEST and platform.allow_quit() and not quitting and is_inside_tree():
		quitting=true
		fx.fade_out()
		await get_tree().create_timer(.24).timeout
		platform.request_quit(get_tree())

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

func command(op,args=[],page="",page_arg=null):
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
	elif op=="devDeck":
		cards.clear()
	apply_state(data)
	if op in ["pref","shift","navigate","useScroll"] and g.status=="play":
		selection=keep
		boost=wind and g.tide>=3
		peek()
	if op in ["buy","exchange","tryGear","license","supply","yard","sell","refitShip","polish","reroll"]:
		fx.play("handleCoins",-8.)
	elif op=="shift": fx.play("metalLatch",-10.)
	else: fx.play("metalClick",-7.)
	if page!="": pages.open(page,page_arg)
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
	return Vector2(11+518./cols*(i%cols+.5),ly_card_y0+ly_card_step*floori(float(i)/cols))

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
		hand_clears=after.g.status in ["won","victory"]
		if hand_clears:result_tier=maxi(1,result_tier)
		milestone_level=0
		goal_broken=false
		goal_break_time=-9.
		clear_flash_time=-9.
		secondary_fired=false
		aftershock_time=-9.
		hitstop_until=-9.
		current_surge=1.
		target_heat=0.
		target_mult_scale=0.
		var final_mult=float(hand.steps[-1].b) if not hand.steps.is_empty() else 1.
		peak_heat=heat_info(hand.points,final_mult,after.g.score,g.goal).heat
		max_observed_heat=0.
		max_observed_trauma=0.
		banked=false
		if prefs.fast or prefs.calm:
			if hand_clears:fx.clear_fanfare(result_tier,after.g.status=="victory")
			else:fx.reward(result_tier,peak_heat>=.92)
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
		c.seat=Impact.seat(i if played else reserve,selection.size() if played else layout.size()-selection.size(),c.w,played,ly_played_y,ly_reserve_y)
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
	fx.stop_pending()
	fx.play("cardPlace2",-8.)
	finish()

func clear_vfx():
	particles.clear()
	rings.clear()
	bolts.clear()
	crescents.clear()
	shockwaves.clear()
	float_tags.clear()
	shake_trauma=0.
	shake_pos=Vector2.ZERO
	shake_vel=Vector2.ZERO
	flash_alpha=0.
	vignette_level=0.
	bloom_level=0.
	score_heat=0.
	target_heat=0.
	peak_heat=0.
	wave_mult_scale=0.
	target_mult_scale=0.
	milestone_level=0
	goal_broken=false
	goal_break_time=-9.
	clear_flash_time=-9.
	hitstop_until=-9.
	secondary_fired=false
	aftershock_time=-9.
	spray_accum=0.
	current_surge=1.
	apply_shake(Vector2.ZERO)
	if surf:
		surf.set_shader_parameter("impact",0.)
		surf.set_shader_parameter("heat",0.)
		surf.set_shader_parameter("mult_scale",0.)
		surf.set_shader_parameter("flash",0.)
		surf.set_shader_parameter("windup",0.)
	if ocean:
		ocean.set_shader_parameter("heat",0.)
		ocean.set_shader_parameter("mult_scale",0.)
		ocean.set_shader_parameter("flash",0.)
	if shock_rect:
		shock_rect.visible=false
	if vfx_add:
		vfx_add.queue_redraw()
	if score_fg:
		score_fg.queue_redraw()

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
	hand_clears=false
	burst_time=-9.
	pulse_time=-9.
	digits_time=-9.
	wave_target=0.0
	thunder_at=-99.
	gear_time.clear()
	clear_vfx()
	ship.modulate=Color.WHITE

func score_tier(points):
	var gain=float(points)/maxf(1.,float(g.goal))
	if gain>=40.0:return 3
	if gain>=4.0:return 2
	if gain>=1.0:return 1
	return 0

func mult_scale(b):
	var m=maxf(1.,float(b))
	if m<=2.:return 0.0
	return clampf(log(m/2.0)/log(1200.0),0.,1.)

func heat_info(points,mult,total_after,goal_val):
	var safe_goal=maxf(1.,float(goal_val))
	var pts=maxf(0.,float(points))
	var ratio=pts/safe_goal
	var cleared=float(total_after)>=safe_goal
	var m_scale=mult_scale(mult)
	if ratio>=1000.0 or pts>=1e8:
		var t=clampf((log(maxf(ratio,1000.0))/log(10.0)-3.0)/6.0,0.,1.)
		return {"level":4,"heat":maxf(lerpf(.94,1.0,t),m_scale),"mult_scale":m_scale}
	if ratio>=40.0:
		var t=clampf((log(ratio)-log(40.0))/(log(1000.0)-log(40.0)),0.,1.)
		return {"level":3,"heat":maxf(lerpf(.76,.92,t),m_scale*.92),"mult_scale":m_scale}
	if ratio>=4.0:
		var t=clampf((log(ratio)-log(4.0))/(log(40.0)-log(4.0)),0.,1.)
		return {"level":2,"heat":maxf(lerpf(.50,.74,t),m_scale*.82),"mult_scale":m_scale}
	if ratio>=1.0 or cleared:
		var t=clampf((maxf(ratio,.2)-.2)/3.8,0.,1.)
		return {"level":1,"heat":maxf(lerpf(.26,.48,t),m_scale*.68),"mult_scale":m_scale}
	return {"level":0,"heat":m_scale*.48,"mult_scale":m_scale}

func fx_rand():
	fx_rng_seed=(fx_rng_seed*1103515245+12345)&0x7fffffff
	return float(fx_rng_seed)/2147483647.0

func add_shake(amount: float):
	if not prefs.calm:
		shake_trauma=minf(1.0,shake_trauma+amount)
		max_observed_trauma=maxf(max_observed_trauma,shake_trauma)

func punch_camera(impulse: Vector2,trauma:=0.0):
	if prefs.calm:return
	shake_vel+=impulse
	if trauma>0.:add_shake(trauma)

func add_flash(alpha: float,color: Color):
	if not prefs.calm:
		flash_alpha=maxf(flash_alpha,alpha)
		flash_color=color
		bloom_level=maxf(bloom_level,minf(.72,alpha*1.65))
		bloom_tint=Vector3(color.r,color.g,color.b)

func spawn_shockwave(center: Vector2,force: float,duration:=0.42,aberration:=0.004):
	if prefs.calm:return
	if shockwaves.size()>=2:
		shockwaves.remove_at(0)
	shockwaves.append({
		"center":Vector2(center.x/540.,center.y/stage_height),
		"age":0.,
		"dur":duration,
		"force":force,
		"aberration":aberration,
		"thick":.065
	})

func spawn_crescent(center: Vector2,max_radius: float,angle: float,duration: float,tint: Color,stretch:=Vector2(1.15,.68)):
	if prefs.calm:return
	crescents.append({
		"center":center,
		"max_r":max_radius,
		"angle":angle,
		"stretch":stretch,
		"age":0.,
		"dur":duration,
		"tint":tint
	})

func push_particle(p: Dictionary):
	if particles.size()>=MAX_PARTICLES:
		particles.remove_at(0)
	particles.append(p)

func spawn_burst(origin: Vector2,count: int,speed: float,tint: Color,kind:="spark"):
	if prefs.calm:return
	for i in count:
		var ang=TAU*(float(i)/maxf(1.,float(count)))+(fx_rand()-.5)*.45
		var spd=speed*(.45+.9*fx_rand())
		var life=.28+.38*fx_rand()
		if kind=="shard":life=.45+.52*fx_rand()
		var sz=2.5+4.2*fx_rand()
		if kind=="shard":sz=4.5+5.5*fx_rand()
		push_particle({
			"kind":kind,
			"p":origin+Vector2((fx_rand()-.5)*14.,(fx_rand()-.5)*10.),
			"v":Vector2(cos(ang),sin(ang)-.35)*spd,
			"life":life,
			"age":0.,
			"size":sz,
			"rot":fx_rand()*TAU,
			"spin":(fx_rand()-.5)*14.,
			"tint":tint.lerp(CREAM,fx_rand()*.38)
		})

func spawn_ring(center: Vector2,max_radius: float,duration: float,tint: Color,thickness:=4.5,aspect:=0.42):
	if prefs.calm:return
	rings.append({
		"center":center,
		"max_r":max_radius,
		"age":0.,
		"dur":duration,
		"tint":tint,
		"thickness":thickness,
		"aspect":aspect
	})

func spawn_bolt(start: Vector2,end: Vector2,tint: Color,duration:=0.24,width:=3.2):
	if prefs.calm:return
	var s=fx_rand()*100.
	var main_pts=Impact.lightning_points(start,end,s,26.,9)
	var subs=[]
	if main_pts.size()>5:
		var fork_i=2+int(fx_rand()*3.)
		var fork_origin=main_pts[fork_i]
		var fork_end=fork_origin+Vector2((fx_rand()-.5)*130.,55.+fx_rand()*75.)
		subs.append(Impact.lightning_points(fork_origin,fork_end,s+19.3,16.,5))
	bolts.append({
		"pts":main_pts,
		"subs":subs,
		"tint":tint,
		"age":0.,
		"dur":duration,
		"width":width
	})

func spawn_wave_splash(origin: Vector2,count: int,speed: float,tint: Color,size_scale:=1.0):
	if prefs.calm:return
	for i in count:
		var side=-1. if i%2==0 else 1.
		var ang=-PI*.5+side*(.26+.95*fx_rand())
		var spd=speed*(.48+.92*fx_rand())
		var is_mote=i%4==0
		var sz=(5.5+6.5*fx_rand() if is_mote else 7.0+8.5*fx_rand())*clampf(size_scale,.7,1.9)
		var life=.34+.42*fx_rand()
		push_particle({
			"kind":"mote" if is_mote else "droplet",
			"p":origin+Vector2(side*(6.+22.*fx_rand()),(fx_rand()-.5)*14.),
			"v":Vector2(cos(ang),sin(ang))*spd,
			"life":life,
			"age":0.,
			"size":sz,
			"rot":0.,
			"spin":0.,
			"tint":tint.lerp(Color("e8feff"),.4+.45*fx_rand())
		})

func spawn_spray(dt: float,heat: float,m_scale: float):
	var power=clampf(maxf(heat,m_scale*.85),0.,1.)
	if prefs.calm or power<=.10:return
	var rate=lerpf(5.,38.,clampf((power-.10)/.90,0.,1.))
	spray_accum+=dt*rate
	var cap=0
	while spray_accum>=1. and cap<6:
		spray_accum-=1.
		cap+=1
		var is_mote=fx_rand()<.42
		var col=Color("4eeef2").lerp(Color("e8feff"),.35+.65*fx_rand())
		if power>.60 and fx_rand()<.25:col=GOLD.lerp(Color("e8feff"),.5)
		var sz=(4.5+9.0*maxf(m_scale,power*.8)*(.6+.5*fx_rand())) if is_mote else (6.0+8.0*power)
		push_particle({
			"kind":"mote" if is_mote else "droplet",
			"p":Vector2(24.+fx_rand()*492.,ly_score_top+12.+fx_rand()*16.),
			"v":Vector2((fx_rand()-.5)*(40.+90.*power),-(60.+135.*power+fx_rand()*65.)),
			"life":.42+.52*fx_rand(),
			"age":0.,
			"size":sz,
			"rot":0.,
			"spin":0.,
			"tint":col
		})

func trigger_milestone(level: int):
	if level<=milestone_level:return
	milestone_level=level
	if not prefs.calm:
		var sc=score_center()
		var tint=Color("5ef2ff") if level<=2 else (GOLD if level==3 else Color("ecfeff"))
		spawn_ring(sc,160.+55.*level,.34+.06*level,tint,2.8+level*.9,.38)
		spawn_wave_splash(sc,10+level*5,165.+45.*level,tint,.92+.22*level)
		spawn_crescent(sc+Vector2(-24,-6),78.+28.*level,-.42,.34,tint)
		spawn_crescent(sc+Vector2(24,-6),78.+28.*level,.42,.34,tint)
		if level>=2:
			punch_camera(Vector2(0,90.+45.*level),.16+.08*level)
			add_flash(.12+.05*level,Color("c8fbff").lerp(tint,.35))
			spawn_shockwave(sc,.018+.008*level,.38,.003)
			spawn_bolt(Vector2(140.+fx_rand()*260.,ly_banner_top+5.),sc+Vector2((fx_rand()-.5)*140.,-10.),Color("70f4ff"),.20,1.9)
		if level>=3:
			spawn_burst(sc,14,220.,Color("8af6ff"),"shard")
			spawn_bolt(Vector2(80.+fx_rand()*380.,ly_banner_top+3.),sc+Vector2((fx_rand()-.5)*180.,20.),GOLD,.26,2.4)
	fx.milestone(level)

func trigger_crest_explosion(tier: int,heat: float):
	if prefs.calm:return
	var sc=score_center()
	var h=clampf(heat,0.,1.)
	var s_scale=.9+maxf(wave_mult_scale,h)*.85
	var tint=Color("62f4ff").lerp(GOLD,smoothstep(.55,1.,h)*.35)
	if tier<=0 and h<.2:
		spawn_wave_splash(sc,10,130.,Color("7ef6ff"),.8)
		return
	punch_camera(Vector2(0,180.+110.*tier+90.*h),.22+.18*tier+.24*h)
	add_flash(.12+.10*tier+.14*h,Color("e6fcff").lerp(tint,.35))
	spawn_shockwave(sc,.020+.014*tier+.016*h,.44+.06*tier,.003+.002*tier)
	spawn_ring(sc,230.+55.*tier,.38+.08*tier,tint,3.6+tier*1.1,.40)
	spawn_crescent(sc+Vector2(-28,-4),110.+34.*tier,-.38,.36+.05*tier,tint)
	spawn_crescent(sc+Vector2(28,-4),110.+34.*tier,.38,.36+.05*tier,tint)
	spawn_wave_splash(sc,18+tier*8+int(h*12.),220.+55.*tier,tint,s_scale)
	if tier>=1:
		spawn_ring(sc,160.+40.*tier,.28+.06*tier,Color("ecfeff"),2.4+tier*.6,.48)
		spawn_burst(sc,8+tier*6,210.+30.*tier,GOLD,"shard")
	if tier>=2 or h>=.55:
		thunder_at=time
		spawn_bolt(Vector2(110.+fx_rand()*100.,ly_banner_top+1.),sc+Vector2(-90.,-8.),Color("68f0ff"),.26,2.2)
		spawn_bolt(Vector2(330.+fx_rand()*100.,ly_banner_top+1.),sc+Vector2(90.,-8.),GOLD,.24,2.0)
		spawn_ring(sc,310.+50.*tier,.52,Color("7ef4ff"),2.4,.32)
	if tier>=3 or h>=.88:
		hitstop_until=time+.065
		spawn_bolt(Vector2(270.,ly_banner_top),sc,Color("e8feff"),.32,2.8)
		spawn_burst(sc,24,310.,Color("6ceeff"),"shard")

func trigger_aftershock():
	secondary_fired=true
	aftershock_time=time
	fx.aftershock()
	if prefs.calm:return
	var sc=score_center()
	punch_camera(Vector2(0,-290.),.48)
	add_flash(.28,Color("9ef8ff"))
	spawn_shockwave(sc,.052,.48,.006)
	spawn_ring(sc,360.,.48,Color("5ef0ff"),4.6,.38)
	spawn_ring(sc,260.,.34,GOLD,3.2,.52)
	spawn_crescent(sc+Vector2(-38,6),185.,-.48,.42,Color("6cf4ff"),Vector2(1.25,.72))
	spawn_crescent(sc+Vector2(38,6),185.,.48,.42,GOLD,Vector2(1.25,.72))
	spawn_bolt(Vector2(64.+fx_rand()*80.,ly_banner_top+3.),sc+Vector2(-120.,10.),Color("70f4ff"),.26,2.4)
	spawn_bolt(Vector2(396.+fx_rand()*80.,ly_banner_top+3.),sc+Vector2(120.,10.),GOLD,.26,2.4)
	spawn_wave_splash(sc,24,340.,Color("9ef8ff"),1.5)
	spawn_burst(sc,16,290.,GOLD,"shard")
	for i in 16:
		push_particle({
			"kind":"mote",
			"p":Vector2(40.+fx_rand()*460.,ly_banner_top+10.+fx_rand()*50.),
			"v":Vector2((fx_rand()-.5)*48.,25.+fx_rand()*75.),
			"life":.58+.42*fx_rand(),
			"age":0.,
			"size":5.5+7.0*fx_rand(),
			"rot":0.,
			"spin":0.,
			"tint":GOLD.lerp(CREAM,.35+.45*fx_rand())
		})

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

func push_float_tag(pos: Vector2, text: String, tint: Color):
	if text.is_empty():return
	if float_tags.size()>=6:float_tags.pop_front()
	float_tags.append({"p":pos,"text":text,"tint":tint,"age":0.0,"dur":0.58})

func strike():
	previous_beat=beat if not beat.is_empty() else visual_beats[0]
	beat=visual_beats[step_index]
	pulse_time=time
	var src=beat.get("source")
	var id=beat.get("id")
	var raw_points=float(beat.a)*float(beat.b)
	var ratio=raw_points/maxf(1.0,float(g.goal))
	var info=heat_info(raw_points,beat.b,g.score+raw_points,g.goal)
	target_heat=maxf(target_heat,info.heat)
	target_mult_scale=maxf(target_mult_scale,info.mult_scale)
	max_observed_heat=maxf(max_observed_heat,target_heat)
	wave_target=maxf(wave_target,clampf(log(1.0+ratio)/log(25.0),0.,1.))
	var surge=float(beat.b)/maxf(1.,float(previous_beat.b))
	current_surge=surge
	if not goal_broken and float(g.score)+raw_points>=float(g.goal):
		goal_broken=true
		goal_break_time=time
		fx.breakthrough(int(info.level))
		if not prefs.calm:
			var bar_tip=Vector2(270.,ly_bar_y+3.)
			punch_camera(Vector2(0,-68.),.16)
			add_flash(.13,GOLD)
			spawn_ring(bar_tip,95.,.34,GOLD,3.2,.65)
			spawn_burst(bar_tip,14,175.,GOLD,"spark")
	if int(info.level)>milestone_level:
		trigger_milestone(int(info.level))
	if thunder_at<0. and ratio>=4.:
		thunder_at=time
		fx.thunder(1.0+clampf(log(ratio)/log(100.),0.,.6))
		punch_camera(Vector2(0,115.),.22)
		add_flash(.16,Color("a4ecff"))
		spawn_shockwave(score_center(),.022,.36,.003)
		spawn_bolt(Vector2(210.+fx_rand()*120.,ly_banner_top+1.),Vector2(270.,ly_banner_bot-2.),Color("70f2ff"),.24,2.2)
	var gear=src and src in g.items
	var special=beat.name in ["五件齐鸣","破浪","雷鸣炮","乘风"]
	var short_add=str(beat.get("add",""))
	var tag_tint=Impact.MULT if beat.b!=previous_beat.b else BLUE
	if id!=null and cards.has(int(id)):
		cards[int(id)].hit=time
		var card_pos=cards[int(id)].seat.origin if cards[int(id)].has("seat") else cards[int(id)].p
		if short_add:push_float_tag(card_pos+Vector2(0,-66.),short_add,tag_tint)
		if not prefs.calm:
			spawn_burst(card_pos+Vector2(0,-24),5+int(score_heat*8.),95.+score_heat*75.,tag_tint,"spark")
	if gear:
		gear_time[src]=time
		var gpos=gear_center(g.items.find(src))
		if short_add:push_float_tag(gpos+Vector2(0,42.),short_add,gear_tone(src))
		if not prefs.calm:
			spawn_burst(gpos,6+int(score_heat*8.),115.+score_heat*70.,gear_tone(src),"spark")
	if special:
		for k in g.items:gear_time[k]=time
		burst_time=time
		if short_add:push_float_tag(score_center()+Vector2(0,-48.),beat.name+" "+short_add,GOLD)
		add_shake(.26+.14*score_heat)
		add_flash(.20,GOLD)
		spawn_ring(score_center(),245.,.38,GOLD,4.8,.42)
		spawn_burst(score_center(),18,220.,GOLD,"shard")
		spawn_bolt(Vector2(270.,ly_banner_top+1.),score_center(),GOLD,.22,3.2)
	# Card runs accelerate. Let a big multiplier hang before the next hit.
	var rapid=hand.steps.size()>=50
	var wait=lerpf(.184,.116,minf(1.,step_index/8.))
	if step_index==0:wait=.194
	elif special:wait=.232
	elif gear:wait=.174 if beat.get("retrigger") else .206
	elif id==null:wait=.158
	if rapid and step_index>0 and not special:wait=.081
	if visual_beats.size()>10 and step_index>4 and not special:
		wait*=lerpf(1.0,.56,clampf((float(step_index)-4.)/14.,0.,1.))
	wait=maxf(.055,wait)
	if surge>=1.5:
		punch_camera(Vector2(0,minf(150.,45.+log(surge)*48.)),minf(.32,.10+log(surge)*.10))
		spawn_ring(score_center(),150.+50.*maxf(score_heat,wave_mult_scale),.28,Color("68f4ff"),2.8,.44)
		spawn_crescent(score_center()+Vector2(0,-4),85.+45.*wave_mult_scale,0.,.26,Color("68f4ff"),Vector2(1.1,.6))
		spawn_wave_splash(score_center(),10+int(maxf(score_heat,wave_mult_scale)*10.),175.+50.*wave_mult_scale,Color("7ef6ff"),.95+.65*wave_mult_scale)
		wait+=.025
		if surge>=2. and not rapid:
			wait+=.045
			if not prefs.calm:
				spawn_shockwave(score_center(),.018,.30,.003)
				hitstop_until=time+.035
				wait+=.035
	fx.pulse(beat,step_index,rapid,surge)
	step_index+=1
	next_step=time+wait

func advance_score():
	if phase=="score" and time>=next_step:
		if step_index<visual_beats.size():
			strike()
		else:
			phase="windup"
			since=time
			next_step=time+(.135+.025*result_tier if (hand_clears or result_tier>=1) else .095)
			fx.windup_riser(result_tier,hand_clears)
	elif phase=="windup" and time>=next_step:
		phase="crest"
		digits_time=time
		burst_time=time
		target_heat=maxf(target_heat,peak_heat)
		max_observed_heat=maxf(max_observed_heat,target_heat)
		if result_tier>0:wave_target=maxf(wave_target,.37+result_tier*.19)
		trigger_crest_explosion(result_tier,peak_heat)
		fx.reward(result_tier,peak_heat>=.92)
	elif phase=="crest":
		if peak_heat>=.92 and not secondary_fired and time-digits_time>=.14:
			trigger_aftershock()
		if time-digits_time>.38+.16*result_tier:
			phase="collect"
			since=time
			return_cards()
			fx.play("cardFan1",-15.,1.25)
	elif phase=="collect":
		if not prefs.calm:
			var u=clampf((time-since)/.297,0.,1.)
			var comet=Vector2(270,ly_score_top+21.).bezier_interpolate(Vector2(38,ly_gear_y+28.),Vector2(38,ly_gear_y+28.),Vector2(68,ly_score_num_y+12.),u)
			if u<.95 and fx_rand()<.65:
				push_particle({"kind":"mote","p":comet,"v":Vector2((fx_rand()-.5)*40.,(fx_rand()-.5)*40.),"life":.28,"age":0.,"size":8.+6.*peak_heat,"rot":0.,"spin":0.,"tint":Color("7ef6ff").lerp(GOLD,.45)})
		if not banked and time-since>=Impact.BANK:
			banked=true
			if hand_clears:
				clear_flash_time=time
				fx.clear_fanfare(result_tier,after.g.status=="victory")
				if not prefs.calm:
					spawn_burst(Vector2(270.,ly_bar_y+3.),18+result_tier*6,170.,GOLD,"spark")
					spawn_burst(Vector2(152.,ly_bar_y+3.),10+result_tier*4,130.,Color("7ef6ff"),"spark")
					spawn_ring(Vector2(270.,ly_bar_y+3.),95.+22.*result_tier,.36,GOLD,3.4,.70)
					add_flash(.16,GOLD)
					punch_camera(Vector2(0,-95.),.18+.06*result_tier)
			else:
				fx.deposit(result_tier)
				if result_tier>0:
					var end_x=35.+235.*clampf(after.g.score/maxf(1.,g.goal),0.,1.)
					spawn_burst(Vector2(end_x,ly_bar_y+3.),10+result_tier*5,130.,GOLD,"spark")
					spawn_ring(Vector2(end_x,ly_bar_y+3.),65.+18.*result_tier,.28,GOLD,2.6,.75)
					add_shake(.08+.06*result_tier)
		var collect_dur=.68 if hand_clears else .39
		if time-since>collect_dur:finish()
	elif phase=="discard":
		if step_index<selection.size() and time>=next_step:
			fx.slide(1.12-.08*step_index,-12.)
			step_index+=1
			next_step=time+.038
		if time-since>.285+.038*(selection.size()-1):finish()

func rolled(before,after_text,value,fraction):
	if before==value or fraction>=.99:return after_text
	if absf(float(value))>=1e11:
		var lo=log(maxf(1.0,absf(float(before))))/log(10.0)
		var hi=log(absf(float(value)))/log(10.0)
		var ev=lerpf(lo,hi,1.0-pow(1.0-fraction,3.0))
		var ex=int(floorf(ev))
		var mant=pow(10.0,ev-float(ex))
		if mant>=9.9995:
			mant=1.0
			ex+=1
		return "%.3fe%d"%[mant,ex]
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
	var ready=guide_play_ready()
	var stamp=[busy,menu_open,boost,g.throws,g.plays,selection.size(),ready]
	if stamp==last_action_state:return
	last_action_state=stamp
	for i in 2:
		var b=commands[i]
		b.visible=not menu_open
		b.glyph=("sail" if i else ("fast" if busy else "discard"))
		b.caption=("乘风出牌" if boost else "出牌  %d"%g.plays) if i else ("跳过计分" if busy else "弃牌  %d"%g.throws)
		b.accessibility_name=b.caption
		b.disabled=(busy and i==1) or (not busy and (not selection or (i==0 and g.throws==0)))
		b.highlight=i==1 and ready
		b.mouse_default_cursor_shape=CURSOR_ARROW if b.disabled else CURSOR_POINTING_HAND
		b.queue_redraw()

func _process(delta):
	if not g or paused_by_host:return
	delta=minf(delta,0.05)
	refresh_actions()
	time+=delta
	var dt=minf(delta,.033)
	if phase=="idle":
		target_heat=0.0
		target_mult_scale=0.0
	score_heat=lerpf(score_heat,target_heat,1.-exp(-7.*delta))
	wave_mult_scale=lerpf(wave_mult_scale,target_mult_scale,1.-exp(-7.*delta))
	max_observed_heat=maxf(max_observed_heat,score_heat)
	wave_energy=lerpf(wave_energy,wave_target,1.-exp(-5.*delta))
	fx.wave_mix(maxf(wave_energy,maxf(score_heat,wave_mult_scale)*.55),phase!="idle")
	var vfx_active=not particles.is_empty() or not rings.is_empty() or not bolts.is_empty() or not crescents.is_empty() or not shockwaves.is_empty() or shake_trauma>.005 or shake_pos.length_squared()>.04 or flash_alpha>.005 or bloom_level>.005 or vignette_level>.005 or score_heat>.015 or wave_mult_scale>.015
	var settled=phase=="idle" and time-last_input>2.5 and not vfx_active
	if not demo and (menu_open or settled) and wave_energy<.015:
		if not resting:
			resting=true
			apply_shake(Vector2.ZERO)
			if shock_rect:shock_rect.visible=false
			queue_redraw()
			if vfx_add:vfx_add.queue_redraw()
		return
	resting=false
	var sim_dt=dt*(.12 if time<hitstop_until and not prefs.calm else 1.0)
	display_clock+=sim_dt
	# Update particles, rings, bolts, crescents, shockwaves.
	var i=particles.size()-1
	while i>=0:
		var pt=particles[i]
		pt.age+=sim_dt
		if pt.age>=pt.life:
			particles.remove_at(i)
		else:
			if pt.kind=="mote":
				pt.v.y+=90.*sim_dt
				pt.v*=exp(-2.2*sim_dt)
				pt.p+=pt.v*sim_dt
			elif pt.kind=="droplet":
				pt.v.y+=360.*sim_dt
				pt.v*=exp(-.85*sim_dt)
				pt.p+=pt.v*sim_dt
			elif pt.kind=="shard":
				pt.v.y+=320.*sim_dt
				pt.v*=exp(-1.4*sim_dt)
				pt.p+=pt.v*sim_dt
				pt.rot+=pt.spin*sim_dt
			else:
				pt.v.y+=210.*sim_dt
				pt.v*=exp(-2.6*sim_dt)
				pt.p+=pt.v*sim_dt
		i-=1
	i=rings.size()-1
	while i>=0:
		rings[i].age+=dt
		if rings[i].age>=rings[i].dur:rings.remove_at(i)
		i-=1
	i=bolts.size()-1
	while i>=0:
		bolts[i].age+=dt
		if bolts[i].age>=bolts[i].dur:bolts.remove_at(i)
		i-=1
	i=crescents.size()-1
	while i>=0:
		crescents[i].age+=dt
		if crescents[i].age>=crescents[i].dur:crescents.remove_at(i)
		i-=1
	i=shockwaves.size()-1
	while i>=0:
		shockwaves[i].age+=dt
		if shockwaves[i].age>=shockwaves[i].dur:shockwaves.remove_at(i)
		i-=1
	i=float_tags.size()-1
	while i>=0:
		float_tags[i].age+=dt
		if float_tags[i].age>=float_tags[i].dur:float_tags.remove_at(i)
		i-=1
	if not prefs.calm and not menu_open and phase in ["score","windup","crest"]:
		spawn_spray(dt,score_heat,wave_mult_scale)
	# Critically-damped spring camera impulse + subtle micro-tremor.
	var spring_acc=-shake_pos*460.-shake_vel*24.
	shake_vel+=spring_acc*dt
	shake_pos+=shake_vel*dt
	if shake_pos.length_squared()<.02 and shake_vel.length_squared()<1.:
		shake_pos=Vector2.ZERO
		shake_vel=Vector2.ZERO
	shake_trauma=maxf(0.,shake_trauma-dt*(2.1 if phase=="crest" else 2.6))
	flash_alpha=maxf(0.,flash_alpha-dt*3.4)
	bloom_level=maxf(0.,bloom_level-dt*3.2)
	var target_vig=(.16+.08*result_tier) if (phase=="windup" and not prefs.calm and not menu_open) else ((.12*score_heat) if (phase=="crest" and not prefs.calm and not menu_open) else 0.)
	vignette_level=lerpf(vignette_level,target_vig,1.-exp(-9.*dt))
	if vignette_level<.005 and target_vig==0.:vignette_level=0.
	var offset=Vector2.ZERO
	if not prefs.calm and (shake_trauma>.001 or shake_pos!=Vector2.ZERO):
		var tremor=shake_trauma*shake_trauma*5.5
		offset=shake_pos+Vector2(sin(time*83.7),cos(time*97.3))*tremor
	apply_shake(offset)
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
	var scoring_now=phase in ["score","windup","crest","collect"]
	var sea_energy=wave_energy if not prefs.calm and scoring_now else 0.0
	var sea_heat=score_heat if not prefs.calm and scoring_now else 0.0
	var sea_ms=wave_mult_scale if not prefs.calm and scoring_now else 0.0
	var roll=2.0+(sea_energy+maxf(sea_heat,sea_ms)*.5)*6.5
	var shock=exp(-10.*(time-thunder_at))
	ship.position=Vector2(16+sin(t*1.22)*roll,ly_banner_top-2.+sin(t*2.1)*roll-sea_energy*6.-shock*8.)+shake_offset
	ship.rotation=(.015+(sea_energy+maxf(sea_heat,sea_ms)*.35)*.045)*sin(t*1.68-.6)-shock*.05
	ship.modulate=Color(1.+.35*shock,1.+.46*shock,1.+.68*shock)
	ocean.set_shader_parameter("clock",t)
	ocean.set_shader_parameter("swell",sea_energy)
	ocean.set_shader_parameter("front",.5+.35*sin(t*1.45))
	ocean.set_shader_parameter("heat",sea_heat)
	ocean.set_shader_parameter("mult_scale",sea_ms)
	ocean.set_shader_parameter("flash",flash_alpha if not prefs.calm else 0.)
	surf.set_shader_parameter("clock",t)
	var age=time-burst_time
	var impact=clampf(1.-(time-digits_time)/.45,0.,1.)
	var wind=clampf((time-since)/maxf(.001,next_step-since),0.,1.) if phase=="windup" and not prefs.calm else 0.
	surf.set_shader_parameter("impact",impact)
	surf.set_shader_parameter("strength",.34+.22*result_tier+.28*maxf(sea_heat,sea_ms))
	surf.set_shader_parameter("front",-.15+1.28*clampf(age/.79,0.,1.))
	surf.set_shader_parameter("swell",(clampf(1.6-age,0.,1.)*.64+sea_energy*.32)*motion if result_tier>0 or phase=="score" else maxf(sea_heat,sea_ms)*.42)
	surf.set_shader_parameter("quiet",0.18 if phase=="idle" and sea_heat<=.01 and sea_ms<=.01 else maxf(0.60+sea_energy*.4,maxf(sea_heat,sea_ms)*.92))
	surf.set_shader_parameter("gold",1. if g.wave>=3 or (result_tier>0 and phase in ["crest","collect"]) or sea_heat>=.25 else 0.)
	surf.set_shader_parameter("heat",sea_heat)
	surf.set_shader_parameter("mult_scale",sea_ms)
	surf.set_shader_parameter("flash",flash_alpha if not prefs.calm else 0.)
	surf.set_shader_parameter("windup",wind)
	if shock_rect and shock_mat:
		var show_shock=not prefs.calm and not menu_open and (not shockwaves.is_empty() or vignette_level>.005 or bloom_level>.005)
		shock_rect.visible=show_shock
		if show_shock:
			shock_mat.set_shader_parameter("vignette",vignette_level)
			shock_mat.set_shader_parameter("bloom",bloom_level)
			shock_mat.set_shader_parameter("bloom_tint",bloom_tint)
			var w1_r=0.0
			var w1_f=0.0
			var w2_r=0.0
			var w2_f=0.0
			var ab=0.0
			if shockwaves.size()>=1:
				var s1=shockwaves[0]
				var u1=clampf(s1.age/s1.dur,0.,1.)
				w1_r=lerpf(.02,.88,1.-pow(1.-u1,2.6))
				w1_f=s1.force*pow(1.-u1,1.6)
				ab=maxf(ab,s1.aberration*(1.-u1))
				shock_mat.set_shader_parameter("center",s1.center)
				shock_mat.set_shader_parameter("wave1_thick",s1.thick*(.65+.6*(1.-u1)))
			if shockwaves.size()>=2:
				var s2=shockwaves[1]
				var u2=clampf(s2.age/s2.dur,0.,1.)
				w2_r=lerpf(.02,.82,1.-pow(1.-u2,2.4))
				w2_f=s2.force*pow(1.-u2,1.6)
				ab=maxf(ab,s2.aberration*(1.-u2))
				shock_mat.set_shader_parameter("wave2_thick",s2.thick*(.65+.6*(1.-u2)))
			shock_mat.set_shader_parameter("wave1_r",w1_r)
			shock_mat.set_shader_parameter("wave1_force",w1_f)
			shock_mat.set_shader_parameter("wave2_r",w2_r)
			shock_mat.set_shader_parameter("wave2_force",w2_f)
			shock_mat.set_shader_parameter("aberration",ab)
	if demo and script_index<queued_demo.size() and time>=queued_demo[script_index][0]:
		var ev=queued_demo[script_index]
		script_index+=1
		match ev[1]:
			"pick":pick(ev[2])
			"boost":flip_boost()
			_:submit(ev[1])
	queue_redraw()
	if vfx_add:vfx_add.queue_redraw()
	if score_fg:score_fg.queue_redraw()

func gear_texture(key):
	return gear_stamp(key,int(meta.quality[key]))

func gear_tone(key):
	return Grade.TONES[int(meta.quality[key])]

func gear_center(i):
	return Vector2(91+(i+.5)*(432./state.slots),ly_gear_y)

func _draw():
	if not g:return
	normal()
	draw_top()
	draw_tools()
	var scoring_wave=phase in ["score","windup","crest","collect"]
	var active_heat=score_heat if not prefs.calm and scoring_wave else 0.0
	var active_ms=wave_mult_scale if not prefs.calm and scoring_wave else 0.0
	if (active_heat>.05 or active_ms>.05) and not menu_open:
		Impact.wave_crests(self,ly_score_band,display_clock,active_heat,active_ms)
	if phase=="score" and beat:
		var src=beat.get("source")
		if src and src in g.items:
			var mult=beat.b!=previous_beat.b
			var pos=gear_center(g.items.find(src))+Vector2(0,27)
			var target=Vector2(322 if mult else 218,ly_score_top+28.)
			Impact.wake(self,pos,target,Vector2(pos.x,ly_score_top-5.),(time-pulse_time)/.16,Impact.MULT if mult else BLUE,1.+active_heat*.9)
			if active_heat>=.52:
				Impact.draw_arc(self,pos,target,display_clock,active_heat,Impact.MULT if mult else Color("58f2ff"))
	if phase=="windup" and active_heat>=.22:
		Impact.draw_arc(self,score_center()+Vector2(-95,0),score_center()+Vector2(95,0),display_clock,active_heat,Color("68f2ff"))
	if not prefs.calm:
		for rg in rings:
			var u=clampf(rg.age/rg.dur,0.,1.)
			var radius=lerpf(14.,rg.max_r,1.-pow(1.-u,3.))
			Impact.draw_ring(self,rg.center,radius,rg.thickness*(1.-u*.65),pow(1.-u,1.5),rg.tint,rg.aspect)
	draw_score()
	draw_deck()
	if phase=="collect":
		Impact.wake(self,Vector2(270,ly_score_top+21.),Vector2(68,ly_score_num_y+12.),Vector2(38,ly_gear_y+28.),(time-since)/.297,GOLD,1.+peak_heat*.85)
	if time<notice_until and not menu_open:
		box(Rect2(51,ly_score_bot+1.,438,46),INK,GOLD)
		label(tooltip,60,ly_score_bot+23.,420,17,GOLD)

# Additive glow overlay layer for luminous waves, crescents, soft rays, droplets and fine arcs.
func draw_vfx_add():
	if not g or prefs.calm or menu_open or not vfx_add:return
	var glow_t=vfx_tex("glow")
	var drop_t=vfx_tex("drop")
	var cres_t=vfx_tex("crescent")
	vfx_add.draw_set_transform(shake_offset)
	# Soft radial aura behind active gear icons.
	for i in int(state.slots):
		var key=g.items[i] if i<g.items.size() else ""
		if not key:continue
		var a=time-gear_time.get(key,-9.)
		if a>=0. and a<.33:
			var fade=1.-a/.33
			var pos=gear_center(i)
			var gs=78.+26.*(1.-fade)
			vfx_add.draw_texture_rect(glow_t,Rect2(pos-Vector2.ONE*gs*.5,Vector2.ONE*gs),false,Color(gear_tone(key).lerp(CREAM,.35),.42*fade*fade))
	if phase in ["crest","collect"]:
		Impact.draw_rays(vfx_add,glow_t,score_center(),time-digits_time,result_tier,minf(.72,maxf(peak_heat,score_heat)))
	for cr in crescents:
		var u=clampf(cr.age/cr.dur,0.,1.)
		var r=lerpf(18.,cr.max_r,1.-pow(1.-u,2.8))
		var alpha=pow(1.-u,1.5)*.92
		Impact.draw_crescent(vfx_add,cres_t,cr.center+shake_offset,r,cr.angle,cr.stretch,alpha,cr.tint)
	vfx_add.draw_set_transform(shake_offset)
	for bl in bolts:
		var alpha=pow(1.-clampf(bl.age/bl.dur,0.,1.),1.4)
		Impact.draw_bolt(vfx_add,bl.pts,alpha,bl.tint,bl.width)
		for sub in bl.subs:
			Impact.draw_bolt(vfx_add,sub,alpha*.72,bl.tint,bl.width*.6)
	for pt in particles:
		var u=clampf(pt.age/pt.life,0.,1.)
		var fade=1.-u*u
		if fade<=.02:continue
		if pt.kind=="mote":
			vfx_add.draw_set_transform(shake_offset)
			var s=pt.size*(1.-u*.38)
			vfx_add.draw_texture_rect(glow_t,Rect2(pt.p-Vector2.ONE*s,Vector2.ONE*s*2.),false,Color(pt.tint,fade*.72))
		elif pt.kind=="droplet":
			var vel=pt.v.normalized() if pt.v.length_squared()>.01 else Vector2.UP
			var ang=vel.angle()
			var w=pt.size*(1.1+minf(1.2,pt.v.length()*.003))
			var h=pt.size*.55
			vfx_add.draw_set_transform(pt.p+shake_offset,ang)
			vfx_add.draw_texture_rect(drop_t,Rect2(-w*.6,-h*.5,w,h),false,Color(pt.tint,fade*.88))
		elif pt.kind=="shard":
			vfx_add.draw_set_transform(shake_offset)
			var s=pt.size*(1.-u*.35)
			var v0=pt.p+Vector2(0,-s*1.4).rotated(pt.rot)
			var v1=pt.p+Vector2(s*.72,0).rotated(pt.rot)
			var v2=pt.p+Vector2(0,s*1.4).rotated(pt.rot)
			var v3=pt.p+Vector2(-s*.72,0).rotated(pt.rot)
			vfx_add.draw_colored_polygon(PackedVector2Array([v0,v1,v2,v3]),Color(pt.tint,fade*.92))
		else:
			vfx_add.draw_set_transform(shake_offset)
			var vel=pt.v.normalized() if pt.v.length_squared()>.01 else Vector2.UP
			var len_s=pt.size*(1.8+pt.v.length()*.022)*fade
			vfx_add.draw_line(pt.p,pt.p-vel*len_s,Color(pt.tint,fade),maxf(1.2,pt.size*.55*fade),true)
	vfx_add.draw_set_transform(Vector2.ZERO)

# Foreground layer rendered above additive VFX so digits and trigger tags stay sharp.
func draw_score_fg():
	if not g or menu_open or not score_fg:return
	var sk=ly_score_h/122.0
	if phase in ["score","windup","crest","collect"]:
		var caption=""
		var caption_tint=CREAM
		if phase in ["crest","collect"]:
			caption="本手得分  ·  "+meta.hands[int(hand.h)][0]
			if hand.crest:caption+="  ·  破浪"
			caption_tint=GOLD
			var as_age=(time-aftershock_time) if aftershock_time>=0. else -9.
			Impact.total(score_fg_proxy(),hand.total,time-digits_time,result_tier,maxf(peak_heat,score_heat if not prefs.calm else 0.),as_age)
		else:
			var current=beat if beat else visual_beats[0]
			var prev=previous_beat if previous_beat else current
			caption=current.name+"   "+current.get("add","")
			if current.get("count",1)>1:caption+="   ·   合并 %d 步"%current["count"]
			caption_tint=Impact.MULT if current.b!=prev.b else (GOLD if current.get("source") else CREAM)
			var a=time-pulse_time
			var wind=clampf((time-since)/maxf(.001,next_step-since),0.,1.) if phase=="windup" else 0.
			var fraction=clampf(a/.066,0.,1.)
			var left=rolled(prev.a,current.left,current.a,fraction)
			var right=rolled(prev.b,current.right,current.b,fraction)
			var h_show=score_heat if not prefs.calm else 0.
			var proxy=score_fg_proxy()
			Impact.factor(proxy,left,-1,step_index==1 or current.a!=prev.a,a,wind,h_show,current_surge)
			Impact.factor(proxy,right,1,step_index==1 or current.b!=prev.b,a,wind,h_show,current_surge)
			proxy.label("×",250,ly_score_center+1.,40,roundi(31+10*wind+6.*h_show),GOLD.lerp(CREAM,wind*.5),NUM)
		var pill_w=clampf(big.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x+36.,196.,496.)
		var pill_y=ly_score_top+97.*sk-14.
		var pill_r=Rect2(270.-pill_w*.5,pill_y,pill_w,28.)
		var bw=pill_r.size.x-16.
		var fsize=18
		while big.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,fsize).x>bw and fsize>14:fsize-=1
		var baseline=Vector2(pill_r.position.x+8.,pill_r.get_center().y+baseline_offset(big,fsize))
		for off in [Vector2(-1.5,0),Vector2(1.5,0),Vector2(0,-1.5),Vector2(0,2.0)]:
			score_fg.draw_string(big,baseline+off,caption,HORIZONTAL_ALIGNMENT_CENTER,bw,fsize,INK)
		score_fg.draw_string(big,baseline,caption,HORIZONTAL_ALIGNMENT_CENTER,bw,fsize,caption_tint)
	for ft in float_tags:
		var u=clampf(ft.age/ft.dur,0.,1.)
		var alpha=1.-u*u
		var py=ft.p.y-24.*(1.-pow(1.-u,2.5))
		var tw=NUM.get_string_size(ft.text,HORIZONTAL_ALIGNMENT_LEFT,-1,20).x+20.
		var rect=Rect2(ft.p.x-tw*.5,py-14.,tw,26.)
		var baseline=Vector2(rect.position.x,rect.get_center().y+baseline_offset(NUM,19))
		for off in [Vector2(-1.5,0),Vector2(1.5,0),Vector2(0,-1.5),Vector2(0,2.0)]:
			score_fg.draw_string(NUM,baseline+off,ft.text,HORIZONTAL_ALIGNMENT_CENTER,tw,19,Color(INK,alpha))
		score_fg.draw_string(NUM,baseline,ft.text,HORIZONTAL_ALIGNMENT_CENTER,tw,19,Color(ft.tint,alpha))

class ScoreFgProxy:
	var canvas: Control
	var host
	var BLUE: Color
	var GOLD: Color
	var CREAM: Color
	var INK: Color
	var NUM
	var display_clock: float
	func _init(c,h):
		canvas=c;host=h
		BLUE=h.BLUE;GOLD=h.GOLD;CREAM=h.CREAM;INK=h.INK;NUM=h.NUM
		display_clock=h.display_clock
	func score_center() -> Vector2:
		return host.score_center()
	func xform(p,rot,sc):
		canvas.draw_set_transform(p+host.shake_offset,rot,sc)
	func normal():
		canvas.draw_set_transform(host.shake_offset)
	func box(rect,bg,edge=Color.TRANSPARENT,rad=8,bw=1):
		var st=StyleBoxFlat.new()
		st.bg_color=bg
		if edge.a>0.:
			st.border_color=edge
			st.set_border_width_all(bw)
		st.set_corner_radius_all(rad)
		canvas.draw_style_box(st,rect)
	func rule(a,b,col,w=1.):
		canvas.draw_line(a,b,col,w,true)
	func jewel(p,r,col=null):
		var c=GOLD if col==null else col
		canvas.draw_colored_polygon(PackedVector2Array([p+Vector2(0,-r),p+Vector2(r,0),p+Vector2(0,r),p+Vector2(-r,0)]),c)
	func glint(p,r,col):
		canvas.draw_line(p+Vector2(-r,0),p+Vector2(r,0),col,1.4,true)
		canvas.draw_line(p+Vector2(0,-r),p+Vector2(0,r),col,1.4,true)
	func label(s,x,y,w,sz,col,font=null,align=HORIZONTAL_ALIGNMENT_CENTER):
		var f=host.big if font==null else font
		s=str(s)
		var length=f.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,sz).x
		if length>w:sz=maxi(10,int(sz*w/length))
		var baseline=Vector2(x,y+host.baseline_offset(f,sz))
		canvas.draw_string(f,baseline,s,align,w,sz,col)

func score_fg_proxy():
	score_fg.draw_set_transform(shake_offset)
	return ScoreFgProxy.new(score_fg,self)

func draw_top():
	var dev=rules.dev()
	symbol("compass",Vector2(34,31),31,GOLD)
	label("夜航牌局",57,24,121,26,GOLD,big,HORIZONTAL_ALIGNMENT_LEFT)
	label("开发者版" if dev else "N I G H T   P A S S A G E",58,47,122,11,MINT if dev else LIGHT,small if dev else latin,HORIZONTAL_ALIGNMENT_LEFT)
	var nav=["战绩","牌型","航线","设置"]
	for i in 4:
		var x=279+i*70 if dev else 231+i*80
		var active_nav=hover_zone=="nav%d"%i and phase=="idle" and not menu_open
		if active_nav:box(Rect2(x-31,6,62,48),Color("1a394cb8"),Color("6a91a466"),7)
		symbol(["cup","deck","map","helm"][i],Vector2(x,21),21,GOLD if active_nav else LIGHT)
		label(nav[i],x-30,45,60,15,GOLD if active_nav else LIGHT,small)
	if dev:
		box(Rect2(185,8,57,47),Color("193849"),MINT if state.practice else HAIR,6)
		label("退出" if state.practice else "开发",185,31,57,18,MINT)
	trim(Rect2(16,ly_banner_top,508,ly_banner_h),Color(GOLD,.63))
	for i in 12:
		var lum=.27+.17*sin(display_clock*motion*2.2+i*1.8)
		glint(Vector2(27+(i*97)%478,ly_banner_top+9+(i*37)%66),1.2+(i%3)*.46,Color(CREAM,lum))
	var port=state.port+"   ·   "+(["启航","远航","风暴"][int(g.leg)%3])
	label(port,34,ly_port_y,272,23,GOLD,big,HORIZONTAL_ALIGNMENT_LEFT)
	label("第 %d 海域     /     航段 %d · 3"%[1+floori(g.leg/3.),int(g.leg)%3+1],35,ly_leg_y,235,15,LIGHT,small,HORIZONTAL_ALIGNMENT_LEFT)
	var text=state.score
	var bar=clampf(g.score/g.goal,0.,1.)
	var glow=0.
	if phase=="collect" and banked:
		var a=time-since-Impact.BANK
		glow=clampf(1.-a/.21,0.,1.)
		var u=1.-pow(1.-clampf(a/.145,0.,1.),3.)
		text=rolled(g.score,after.score,after.g.score,u)
		bar=lerpf(bar,clampf(after.g.score/g.goal,0.,1.),u)
	var bar_lit=goal_broken or (phase=="collect" and banked and hand_clears)
	var ca=time-clear_flash_time
	var bar_bounce=exp(-10.*ca)*sin(24.*ca) if (clear_flash_time>=0. and ca>=0. and ca<.45 and not prefs.calm) else 0.
	var bar_h=7.+5.*maxf(0.,bar_bounce)
	var wide=clampf(NUM.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,43).x,30.,153.)
	xform(Vector2(33,ly_score_num_y),0.,Vector2(1.,1.+.23*glow*glow))
	label(text,0,0,wide+2,43,CREAM.lerp(GOLD,maxf(glow,.65 if bar_lit else 0.)),NUM)
	normal()
	label("/ "+state.goal,43+wide,ly_score_num_y+5.,251-wide,18,GOLD if bar_lit else CREAM,latin,HORIZONTAL_ALIGNMENT_LEFT)
	box(Rect2(35,ly_bar_y-(bar_h-7.)*.5,235,bar_h),Color("325061"),Color.TRANSPARENT,3)
	if bar>0:box(Rect2(35,ly_bar_y-(bar_h-7.)*.5,235*bar,bar_h),GOLD if (glow>0. and result_tier>0) or (phase=="collect" and banked and hand_clears) else (MINT.lerp(GOLD,.65) if bar_lit else MINT),Color.TRANSPARENT,3)
	if bar_lit and not prefs.calm:
		var flame_int=1.0 if clear_flash_time>=0. else (.65+.35*score_heat)
		var sweep_age=(time-clear_flash_time) if clear_flash_time>=0. else (time-goal_break_time)
		Impact.bar_flame(self,Rect2(35,ly_bar_y,235,7),display_clock,flame_int,sweep_age)
	if glow>0.:glint(Vector2(35+235*bar,ly_bar_y+3.),11.*glow,CREAM)
	if phase=="collect" and banked and hand_clears:
		var bpop=1.+.25*exp(-12.*ca)*cos(28.*ca) if (ca>=0. and not prefs.calm) else 1.
		var brect=Rect2(278,ly_bar_y-9.,76,24)
		xform(brect.get_center(),0.,Vector2.ONE*bpop)
		box(Rect2(-38,-12,76,24),Color("18140de8"),GOLD,6,2)
		label("破浪过关",-36,0,72,13,GOLD,small)
		normal()
	box(ly_wave_rect,Color("f8c274") if g.wave>=3 else Color("081a2bf2"),GOLD)
	symbol("wave",Vector2(407,ly_wave_rect.get_center().y),21,INK if g.wave>=3 else GOLD)
	label("破浪 ×%d"%(3 if g.rig else 2) if g.wave>=3 else "蓄浪 %d/3"%g.wave,424,ly_wave_rect.get_center().y,75,16,INK if g.wave>=3 else GOLD)
	var guide_hover=hover_zone=="guide" and phase=="idle" and not menu_open
	var guide_on=guide_active()
	box(ly_guide_btn,Color("1a394ce8") if guide_hover else (Color("282114e8") if guide_on else Color("081a2be0")),GOLD if guide_hover or guide_on else Color("7e98a6aa"),7)
	symbol("light",Vector2(405,ly_guide_btn.get_center().y),17,GOLD if guide_hover or guide_on else LIGHT)
	label("玩法指引",418,ly_guide_btn.get_center().y,82,15,GOLD if guide_hover or guide_on else LIGHT,small)
	box(Rect2(22,ly_stats_y,496,ly_stats_h),Color("06192bbd"),Color.TRANSPARENT,5)
	if g.hazard and not prefs.calm:
		for i in 29:
			var a=fmod(time*1.5+i*.381,1.)
			var p=Vector2(42+(73*i)%450-16*a,ly_banner_top+6.+a*(ly_banner_h-68.))
			rule(p,p+Vector2(-4,10),Color(BLUE,.28*sin(a*PI)))
	var sy=ly_stats_y+ly_stats_h*.5+1.
	for i in 4:
		var x=33+i*124
		var val=[g.plays,g.throws,g.coins,deck_count][i]
		label(["出牌","弃牌","金币","牌库"][i],x,sy,45,16,LIGHT,small)
		label(str(int(val)),x+51,sy-1.,49,24,GOLD if i==2 else CREAM,NUM,HORIZONTAL_ALIGNMENT_LEFT)
		if i!=3:jewel(Vector2(x+106,sy),3,HAIR)

func draw_tools():
	label("船具",15,ly_gear_y-15.,65,19,GOLD)
	label("%d / %d"%[g.items.size(),state.slots],15,ly_gear_y+13.,65,15,LIGHT,latin)
	for i in int(state.slots):
		var pos=gear_center(i)
		var side=64 if state.slots==5 else 58
		var key=g.items[i] if i<g.items.size() else ""
		var a=time-gear_time.get(key,-9.)
		var hit=exp(-8.*a)*sin(18.*a)*motion
		var s=1.+.24*hit
		var tilt=hit*.155*(-1 if i%2 else 1)
		xform(pos-Vector2(0,10*hit),tilt,Vector2(s,1.+.13*hit))
		var r=Rect2(-side*.5,-33,side,66)
		if key:
			var color=gear_tone(key)
			box(r,Color("071c2c").lerp(color,.065),Color(color,.45),9)
			var lit=1.0
			if a<.33 and not prefs.calm:
				var u=clampf(a/.33,0.,1.)
				var fade=1.-u
				draw_circle(Vector2.ZERO,side*(.36+.16*u),Color(color.lerp(CREAM,.35),.24*fade))
				draw_arc(Vector2.ZERO,side*(.34+.32*(1.-fade*fade)),0.,TAU,36,Color(color.lerp(CREAM,.55),.75*fade),2.2*fade,true)
				Impact.sparks(self,Vector2(0,-17),a,color,7,32.)
				lit=1.+.35*fade*fade
			if phase=="score" and beat and beat.get("source")==key:
				box(r.grow(2.),Color.TRANSPARENT,GOLD,10,2)
			var extent=Vector2.ONE*(side-10)
			draw_texture_rect(gear_texture(key),Rect2(-extent*.5,extent),false,Color(lit,lit,lit))
			if g.finish.has(key):
				var pin=Vector2(side*.5-5,-27)
				draw_circle(pin,6,INK)
				jewel(pin,5,MINT)
		else:
			draw_circle(Vector2.ZERO,24,Color("061a2bb0"),true,-1.,true)
			draw_arc(Vector2.ZERO,24.,0.,TAU,64,Color("2a4959"),1.,true)
			symbol("anchor",Vector2.ZERO,23,Color("51717f"))
		normal()
	rule(Vector2(24,ly_divider_y),Vector2(516,ly_divider_y),Color("2b475b"))
	pip(g.breeze,Vector2(37,ly_wind_y),23,BLUE)
	label("顺风",53,ly_wind_y,45,17,CREAM)
	for i in int(state.cap):
		var dx=178./state.cap
		var x=111+dx*i
		draw_colored_polygon(PackedVector2Array([Vector2(x+4,ly_wind_y-6.),Vector2(x+dx-3,ly_wind_y-6.),Vector2(x+dx-7,ly_wind_y+7.),Vector2(x,ly_wind_y+7.)]),MINT if i<g.tide else Color("365165"))
	label("%d / %d"%[g.tide,state.cap],289,ly_wind_y,62,16,LIGHT,latin)
	var can_boost=g.tide>=3 and g.hazard!="silence"
	var boost_hover=hover_zone=="boost" and phase=="idle" and not menu_open
	if boost:box(ly_boost_rect,MINT,Color("c8fff4"),7)
	elif can_boost:box(ly_boost_rect,Color("154249") if boost_hover else Color("0d2c35"),MINT,7)
	else:box(ly_boost_rect,Color("102634"),Color("39586a") if boost_hover else Color("274050"),7)
	var b_ink=INK if boost else (MINT if can_boost else Color("7c9aa8"))
	symbol("sail",Vector2(389,ly_wind_y),22,b_ink)
	label("已乘风 ×2" if boost else "乘风 ×2",406,ly_wind_y,101,17,b_ink)
	if guide_boost_ready():
		box(ly_boost_rect.grow(2.),Color.TRANSPARENT,Color("8dfce6"),8,2)

func draw_score():
	var sk=ly_score_h/122.0
	for y in [ly_score_top,ly_score_bot]:
		rule(Vector2(16,y),Vector2(524,y),Color("847352"))
		for x in [17,523]:jewel(Vector2(x,y),4)
	var caption=""
	var caption_color=CREAM
	if phase in ["crest","collect","score","windup"]:
		return
	elif preview:
		var title=meta.hands[int(preview.h)][0]
		label(title,35,ly_score_top+39.*sk,158,26,CREAM,big,HORIZONTAL_ALIGNMENT_LEFT)
		var detail_y=ly_score_top+68.*sk
		box(Rect2(32,detail_y,74,26),Color("292318") if hover_zone=="score" else Color("112838c8"),Color("c9a25c99"),6)
		label("明细 ›",35,detail_y+13.,68,15,GOLD,small)
		var chips=preview.steps[-1].left
		var mult=preview.steps[-1].right
		var result=preview.total
		if NUM.get_string_size(result,HORIZONTAL_ALIGNMENT_LEFT,-1,36).x+NUM.get_string_size(mult+chips,HORIZONTAL_ALIGNMENT_LEFT,-1,29).x<206:
			var right=500
			for part in [[result,36,GOLD,NUM],["=",21,LIGHT,latin],[mult,29,Color("ffb38a"),NUM],["×",21,LIGHT,latin],[chips,29,BLUE,NUM]]:
				var span=part[3].get_string_size(part[0],HORIZONTAL_ALIGNMENT_LEFT,-1,part[1]).x
				right-=span
				label(part[0],right-1,ly_score_top+40.*sk,span+2,part[1],part[2],part[3])
				right-=14
		else:
			label(chips,157,ly_score_top+25.*sk,140,21,BLUE,NUM,HORIZONTAL_ALIGNMENT_RIGHT)
			label("×",298,ly_score_top+25.*sk,30,17,LIGHT,latin)
			label(mult,333,ly_score_top+25.*sk,170,21,Color("ffb38a"),NUM,HORIZONTAL_ALIGNMENT_LEFT)
			label(result,179,ly_score_top+54.*sk,325,28,GOLD,NUM,HORIZONTAL_ALIGNMENT_RIGHT)
		if preview.err:caption=preview.err
		elif g.score+preview.points>=g.goal:caption="本手可达标   ·   潮能 +%d"%preview.gain
		else:caption="距目标还差 %s   ·   潮能 +%d"%[remaining,preview.gain]
		if phase=="idle" and guide_active() and not preview.err:
			if int(g.leg)==0 and int(g.round)==0 and g.seed=="LUNA10":
				if g.score+preview.points>=g.goal:
					caption="已达标！点右下角「出牌」直接过关"
					caption_color=GOLD
				else:
					var matched=0
					var all_recommended=true
					for cid in selection:
						if int(cid) in LUNA_OPENING:matched+=1
						else:all_recommended=false
					if all_recommended and matched<5:
						caption="金勾计分、蓝线不计分 · 再选 %d 张推荐牌"%(5-matched)
					else:
						caption="距目标还差 %s · 推荐三张 5 和两张 K"%remaining
			elif guide_boost_ready():
				caption="潮能满 3 格！可先点「乘风 ×2」再出牌"
				caption_color=MINT
			elif g.score+preview.points>=g.goal:
				caption="本手可达标！点右下角「出牌」过关"
				caption_color=GOLD
	elif phase=="idle" and guide_active():
		var step_tag=""
		var step_main=""
		var step_sub=""
		if int(g.leg)==0 and int(g.round)==0 and g.seed=="LUNA10":
			step_tag="新手指引 1/4"
			step_main="点选 5 张标「推荐」的牌组成葫芦"
			step_sub="三张 5 加两张 K 得 300 分，一手直接过关"
		elif guide_boost_ready():
			step_tag="新手指引 · 乘风"
			step_main="潮能满 3 格！先点「乘风 ×2」再出牌"
			step_sub="花 3 格潮能令本手倍率翻倍，选好牌后一起打出"
		elif int(g.leg)==0:
			step_tag="新手指引 2/4"
			step_main="选 1～5 张牌凑牌型，打满目标分过关"
			step_sub="牌不顺点左下角「弃牌」 · 顺风「%s」牌积潮能"%meta.suitsCN[int(g.breeze)]
		elif int(g.leg)==1:
			step_tag="新手指引 3/4"
			if int(g.wave)>=3:
				step_main="蓄浪已满！下一手自动「破浪」翻倍"
				step_sub="尽量打出高分牌型，放大本手得分"
			elif g.items.size()>0:
				step_main="已装 %d 件船具，出牌自动从左到右触发"%g.items.size()
				step_sub="打顺风「%s」计分牌积潮能，满 3 格可乘风"%meta.suitsCN[int(g.breeze)]
			else:
				step_main="顺风「%s」牌积潮能，大牌型蓄浪"%meta.suitsCN[int(g.breeze)]
				step_sub="满 3 格潮能可点「乘风 ×2」，满 3 层蓄浪自动破浪"
		else:
			step_tag="新手指引 4/4"
			step_main=state.hazard[1] if state.hazard else "第 3 段遭遇风暴"
			step_sub=(state.hazard[2] if state.hazard else "留意本段风暴规则")+" · 点右上「玩法指引」随时复习"
		var gtag_y=ly_guide_open_btn.position.y
		var gtag_cy=ly_guide_open_btn.get_center().y
		box(Rect2(30,gtag_y,154,24),Color("2b2112ee"),GOLD,6)
		symbol("light",Vector2(44,gtag_cy),15,GOLD)
		label(step_tag,54,gtag_cy,124,13,GOLD,small,HORIZONTAL_ALIGNMENT_LEFT)
		var open_hover=hover_zone=="guide_open"
		var skip_hover=hover_zone=="guide_skip"
		box(ly_guide_open_btn,Color("2f2616") if open_hover else Color("172f40"),GOLD,6)
		label("教程",ly_guide_open_btn.position.x,gtag_cy,ly_guide_open_btn.size.x,13,GOLD,small)
		box(ly_guide_skip_btn,Color("223847") if skip_hover else Color("102636"),Color("6f8d9c"),6)
		label("关闭",ly_guide_skip_btn.position.x,gtag_cy,ly_guide_skip_btn.size.x,13,LIGHT,small)
		label(step_main,28,ly_score_top+58.*sk,484,21,CREAM,big)
		label(step_sub,28,ly_score_top+96.*sk,484,15,Color("d9e7eb"),small)
		return
	else:
		var head="选择手牌"
		if state.practice and g.round==0:head="计分演示  ·  不保存"
		elif state.hazard:head=state.hazard[1]
		label(head,36,ly_score_top+42.*sk,468,28,CREAM)
		caption="每手可出 1～5 张牌"
		if str(state.practice)=="high" and g.round==0:caption="弃两张 10 和一张 7；选三张 5 与两张 K，乘风出牌"
		elif str(state.practice)=="single" and g.round==0:caption="选一张 5 出牌，查看普通得分"
		elif str(state.practice)=="long" and g.round==0:caption="只出黑桃 2，让手中九张 K 连续触发"
		elif state.hazard:caption=state.hazard[2]
		elif g.round==0 and g.leg==0 and g.seed=="LUNA10":caption="试试三张 5 和两张 K，组成葫芦"
		elif state.last:caption="上手复盘 ›   "+meta.hands[int(state.last.h)][0]+"    ·    "+state.last.total
	if preview and phase=="idle":label(caption,141,ly_score_top+68.*sk+13.,363,18,caption_color,small,HORIZONTAL_ALIGNMENT_RIGHT)
	else:label(caption,31,ly_score_top+97.*sk,478,17,caption_color,small)

func draw_hand_header():
	label("手牌  %d / 5"%selection.size(),17,ly_hand_hdr_y,98,17,LIGHT,small,HORIZONTAL_ALIGNMENT_LEFT)
	if selection and phase=="idle":
		box(Rect2(118,ly_hand_btn_y,58,28),Color("2b2418") if hover_zone=="clear" else Color("132838"),Color("c9a25c99"),6)
		label("清空",118,ly_hand_hdr_y,58,15,GOLD)
	if g.scrolls:
		box(Rect2(184,ly_hand_btn_y,96,28),Color("194346") if hover_zone=="scroll" else Color("0f2f38"),Color("7af4deaa"),6)
		symbol("scroll",Vector2(201,ly_hand_hdr_y),16,MINT)
		label("航令 ×%d"%g.scrolls.size(),212,ly_hand_hdr_y,64,15,MINT,small)
	if state.hazard:label(state.hazard[1],288,ly_hand_hdr_y,69,15,Color("ffbb97"))
	box(Rect2(382,ly_hand_btn_y,142,28),Color("272a20") if hover_zone=="sort" else Color("122938"),Color("a98a5288"),6)
	symbol("sort",Vector2(398,ly_hand_hdr_y),17,GOLD)
	label("按花色排列" if prefs.sort=="rank" else "按点数排列",410,ly_hand_hdr_y,112,15,GOLD)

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
	if not played:p.y=ly_reserve_y-60.-9.*rise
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
	xform(position_on_table,angle,Vector2(squeeze*maxf(flip,.03),squeeze))
	var f=int(card.foil)
	var ink=RED if card.s in [1.,3.] else DARK
	var col=[Color("fbf9f3"),Color("d5e4ed"),Color("ffe4a3"),Color("e1f8ed"),Color("e9faff"),Color("b4eae8"),Color("ffcab0")][f]
	var edge=GOLD if selected else Color("dcd6c8")
	var accent=Color("c8ae8450") if f==0 else Color([GOLD,HAIR,Color("be883f"),Color("68aabb"),BLUE,Color("248c93"),RED][f],.55)
	box(Rect2(r.position+Vector2(0,5.+4.*lift),r.size),Color("020c1620"),Color.TRANSPARENT,9)
	box(Rect2(r.position+Vector2(0,2.5+2.5*lift),r.size),Color("020c1648"),Color.TRANSPARENT,8)
	box(r,col,edge,8,2 if selected else 1)
	if turn<.5 and motion>.5:
		box(r.grow(-3),DARK,GOLD,6,1)
		symbol("compass",Vector2.ZERO,53,GOLD)
		normal()
		return
	box(r.grow(-5),Color.TRANSPARENT,accent,5,1)
	var rank=rank_of(card.r)
	label(rank,left+10,-37,rank_width(rank,w),34,ink,NUM)
	pip(card.s,Vector2(left+24,-8),20,ink)
	pip(card.s,Vector2(13,14),55,ink)
	if card.r>=11:symbol("crown",Vector2(13,-22),22,accent)
	elif f==0:jewel(Vector2(w*.5-21,-42),4,accent)
	var has_extra=card.get("mark",0) or card.get("temper",0)
	if f:
		label(meta.foils[f][0],left+6,35 if has_extra else 46,w-12,11 if has_extra else 12,ink,small)
		var sweep=fmod(time*.63+id*.073,2.8)
		if sweep<1. and not prefs.calm:
			var y=-52+sweep*90.
			draw_colored_polygon(PackedVector2Array([Vector2(left+6,y+11),Vector2(-left-6,y-7),Vector2(-left-6,y+8),Vector2(left+6,y+22)]),Color(1,1,1,.27))
		glint(Vector2(w*.5-20,-41),7+2*sin(time*4+id)*motion,accent)
	if has_extra:
		var descr=meta.tempers[int(card.get("temper",0))][0] if card.get("temper") else ""
		if card.get("mark"):descr+=meta.marks[int(card.mark)][0]
		label(descr,left+6,49 if f else 46,w-12,10 if f else 11,ink,small)
	if selected:
		var scoring = is_scoring_card(id)
		draw_circle(Vector2(-left-11,-51),11,GOLD if scoring else BLUE,true,-1.,true)
		if scoring:
			rule(Vector2(-left-16,-51),Vector2(-left-12,-47),INK,2.)
			rule(Vector2(-left-12,-47),Vector2(-left-5,-55),INK,2.)
		else:rule(Vector2(-left-16,-51),Vector2(-left-6,-51),INK,2.)
	if is_guide_card(id):
		box(r.grow(2),Color.TRANSPARENT,Color("ffd97a"),11,2)
		box(Rect2(-left-44,-60,40,19),Color("2b2112ee"),GOLD,5,1)
		label("推荐",-left-44,-50,40,12,GOLD,small)
	if fade<1.:box(r,Color(INK,1.-fade),Color.TRANSPARENT,10)
	if staged and hit<.22:
		Impact.card_hit(self,hit,w,GOLD,score_heat if not prefs.calm else 0.)
		box(r.grow(2.),Color.TRANSPARENT,Color(GOLD,.9),11,2)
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

func zone_at(p: Vector2) -> String:
	if phase!="idle" or menu_open:return ""
	var x=p.x
	var y=p.y
	if y<ly_banner_top:
		var cutoff=[271,351,431] if not rules.dev() else [314,384,454]
		if x<180 or (rules.dev() and x<246):return ""
		if x<cutoff[0]:return "nav0"
		if x<cutoff[1]:return "nav1"
		if x<cutoff[2]:return "nav2"
		return "nav3"
	if y>=ly_banner_top and y<ly_banner_bot+2. and ly_guide_btn.has_point(p):return "guide"
	if y>=ly_divider_y+3. and y<ly_score_top-5. and x>359:return "boost"
	if y>=ly_score_top-5. and y<ly_score_bot+1.:
		if guide_active() and not preview:
			if ly_guide_open_btn.has_point(p):return "guide_open"
			if ly_guide_skip_btn.has_point(p):return "guide_skip"
		return "score"
	if y>=ly_score_bot+1. and y<ly_hand_btn_y+35.:
		if x>370:return "sort"
		if x<184 and selection:return "clear"
		if x<284 and g.scrolls:return "scroll"
	return ""

func _gui_input(event):
	if not g or menu_open:return
	last_input=time
	if (event is InputEventMouseButton or event is InputEventScreenTouch) and event.pressed:
		keyboard_focus=false
		fx.unlock_audio()
	if event is InputEventMouseMotion:
		hovered=card_at(event.position)
		hover_zone=zone_at(event.position)
		if hover_zone!="":last_input=time
	if not (event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed):return
	var p=event.position
	var x=p.x
	var y=p.y
	if phase!="idle":return
	if y<ly_banner_top:
		if rules.dev() and x>=182 and x<246:
			if state.practice:start_session(false)
			else:pages.open("dev_home")
		else:
			var cutoff=[271,351,431] if not rules.dev() else [314,384,454]
			pages.open("settings" if x<180 or x>cutoff[2] else ("journal" if x<cutoff[0] else ("hands" if x<cutoff[1] else "map")))
	elif y<ly_banner_bot+2.:
		if ly_guide_btn.has_point(p):
			pages.open("tutorial")
			return
		pages.open("tide" if x>376 and y<ly_wave_rect.end.y+7. else ("deck" if y>ly_stats_y-11. and x>396 else "map"))
	elif y<ly_divider_y+3.:
		var i=int((x-91)/(432./state.slots))
		if x>=91 and i<g.items.size():
			gear_time[g.items[i]]=time
			fx.pulse({"source":g.items[i]},i)
			pages.open("gear",i)
		else:pages.open("tools")
	elif y<ly_score_top-5.:
		if x>359:flip_boost()
		else:pages.open("tide")
	elif y<ly_score_bot+1.:
		if guide_active() and not preview:
			if ly_guide_open_btn.has_point(p):
				pages.open("tutorial")
				return
			if ly_guide_skip_btn.has_point(p):
				command("pref",["guide",false])
				notify_user("已关闭实时提示，可在「玩法指引」随时开启")
				return
		pages.open("breakdown" if preview else ("review" if state.last else "hands"))
	elif y<ly_hand_btn_y+35.:
		if x>370:
			command("pref",["sort","suit" if prefs.sort=="rank" else "rank"])
			fx.play("cardFan1",-12.,1.2)
		elif x<184:
			selection.clear()
			peek()
			fx.play("cardPlace2",-7.)
		elif x<279 and g.scrolls:pages.open("scroll")
		else:pages.open("map")
	elif y<ly_action_y+6.:
		var id=card_at(p)
		if id>=0:pick(id)


func _unhandled_key_input(event):
	if not g or not event.pressed or event.echo:return
	last_input=time
	if event.keycode in [KEY_TAB,KEY_UP,KEY_DOWN,KEY_LEFT,KEY_RIGHT]:
		keyboard_focus=true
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
	var checker = load("res://check.gd")
	if checker != null:
		await checker.new().run(self)
