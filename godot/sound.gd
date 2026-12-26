extends Node

# One voice per transient keeps the paper tail audible beneath the next card.
var pool: Array[AudioStreamPlayer] = []
var pending: Array[Tween] = []
var sea: AudioStreamPlayer
var samples = {}
var enabled = true
var cursor = 0
var paper = 0
var last_hit = ""
var last_play_time = {}
var audio_active = true
var gesture_required = false
var audio_unlocked = true
var host_suspended = false
var last_prefs = null
const NOTES = [1.,1.12246,1.25992,1.49831,1.68179,2.,2.24492,2.51984]
const PENT = [1.0,1.12246,1.25992,1.49831,1.68179]
const SLIDE_START = [.142,.053,.063,.092]

func _ready():
	audio_active = DisplayServer.get_name()!="headless"
	for i in 26:
		var voice = AudioStreamPlayer.new()
		add_child(voice)
		pool.append(voice)
	samples["drum"]=tone("drum",.28)
	samples["pluck"]=tone("pluck",.22)
	samples["chord"]=tone("chord",.86)
	samples["boom"]=tone("boom",.48)
	samples["crack"]=tone("crack",.22)
	samples["riser"]=tone("riser",.14)
	samples["chime"]=tone("chime",.68)
	samples["horn"]=tone("horn",.96)
	samples["shatter"]=tone("shatter",.26)
	sea = AudioStreamPlayer.new()
	add_child(sea)
	sea.stream = clip("loop_water_01")
	sea.stream.loop = true
	sea.volume_db = -32
	sea.pitch_scale = 0.82
	for name in ["cardFan1","cardShove2","cardPlace2","cardSlide1","cardSlide2","cardSlide3","cardSlide4","impactWood_light_000","impactWood_light_001","chipLay1","impactMetal_medium_000","splash_04","splash_01","splash_07","impactBell_heavy_000","impactGlass_light_000","impactGlass_light_001"]:
		clip(name)

# Generate once. The wood keys and the resolving chord share a D major scale.
func tone(kind,duration):
	var wav=AudioStreamWAV.new()
	wav.format=AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate=24000
	var count=roundi(wav.mix_rate*duration)
	var data=PackedByteArray()
	data.resize(2*count)
	for i in count:
		var t=float(i)/wav.mix_rate
		var value
		var phase=TAU*293.665*t
		match kind:
			"drum":
				phase=TAU*(82.*t+2.25*(1.-exp(-61.*t)))
				value=(.58*sin(phase)+.27*sin(2.*phase)+.15*sin(3.*phase))*exp(-15.*t)
			"pluck":
				value=.64*sin(phase)*exp(-20.*t)+.22*sin(phase*2.)*exp(-31.*t)+.14*sin(phase*4.02)*exp(-64.*t)
			"chord":
				var body=.28*sin(phase*.5)+.28*sin(phase)+.19*sin(1.5*phase)
				var ring=.14*sin(2.*phase)+.11*sin(phase*2.52)
				value=(body+ring*exp(-2.*t))*exp(-5.*t)*minf(1.,t*44.)
			"boom":
				var f=TAU*(62.*t+4.8*(1.-exp(-28.*t)))
				var sub=.56*sin(f)+.24*sin(f*.52)+.18*sin(f*1.99)*exp(-9.*t)
				var grit=sin(i*12.9898)*43758.5453
				grit=(grit-floorf(grit))*2.-1.
				value=(sub*exp(-5.8*t)+grit*.12*exp(-24.*t))*minf(1.,t*180.)
			"crack":
				var s=sin(float(i)*78.233+t*117.)*43758.5453
				var n=(s-floorf(s))*2.-1.
				var snap=sin(TAU*(1120.*t-840.*t*t))*exp(-26.*t)
				value=(n*(.65*exp(-19.*t)+.35*exp(-7.5*t)*maxf(0.,sin(t*95.)))+.28*snap)*minf(1.,t*900.)
			"riser":
				var u=clampf(t/maxf(.001,duration),0.,1.)
				var rf=185.*pow(587.33/185.,u)
				var rp=TAU*185.*(duration/log(587.33/185.))*(pow(587.33/185.,u)-1.)
				var rs=sin(float(i)*43.17+t*211.)*43758.5453
				var air=((rs-floorf(rs))*2.-1.)*.18
				var env_r=pow(u,1.8)*minf(1.,(1.-u)*16.)
				value=(.62*sin(rp)+.24*sin(rp*1.5)+air*sin(TAU*rf*.02))*env_r
			"chime":
				var cf=TAU*587.33*t
				var shimmer=.46*sin(cf)*exp(-4.6*t)+.24*sin(cf*1.5)*exp(-6.2*t)+.18*sin(cf*2.0)*exp(-8.5*t)+.12*sin(cf*2.76)*exp(-13.*t)
				value=shimmer*minf(1.,t*260.)
			"horn":
				var hp=TAU*73.42*t
				var h1=.36*sin(hp)+.18*sin(hp*2.)+.12*sin(hp*3.)
				var h2=.22*sin(TAU*110.0*t)+.10*sin(TAU*220.0*t)
				var h3=.24*sin(TAU*146.83*t)+.08*sin(TAU*293.66*t)
				var henv=minf(1.,t*11.)*exp(-2.35*t)
				value=(h1+h2+h3)*henv*.88
			"shatter":
				var ns=sin(float(i)*97.13+t*311.)*43758.5453
				var grit_s=(ns-floorf(ns))*2.-1.
				var bell_s=.32*sin(TAU*2420.*t)*exp(-24.*t)+.24*sin(TAU*3680.*t)*exp(-30.*t)+.16*sin(TAU*4810.*t)*exp(-38.*t)
				value=(bell_s+grit_s*.26*exp(-28.*t))*minf(1.,t*900.)
		var envelope=minf(1.,t*800.)*minf(1.,(count-i)/240.)
		data.encode_s16(i*2,roundi(32767.*value*envelope))
	wav.data=data
	return wav

func clip(key):
	if not samples.has(key):
		samples[key] = load("res://sounds/"+key+(".wav" if key=="riffle" else ".ogg"))
	return samples[key]

func stop_pending():
	for tw in pending:
		if is_instance_valid(tw): tw.kill()
	pending.clear()

func schedule_play(delay: float, key: String, db := -9., pitch := 1., offset := 0.):
	if not enabled or not audio_active or host_suspended or (gesture_required and not audio_unlocked): return
	if delay<=.001:
		play(key,db,pitch,offset)
		return
	var tw=create_tween()
	pending.append(tw)
	tw.tween_interval(delay)
	tw.tween_callback(func():
		pending.erase(tw)
		play(key,db,pitch,offset)
	)

func require_gesture():
	gesture_required = true
	audio_unlocked = false
	stop_pending()
	if sea and sea.playing: sea.stop()
	for voice in pool: voice.stop()

func unlock_audio():
	if audio_unlocked: return
	audio_unlocked = true
	if last_prefs != null and not host_suspended:
		configure(last_prefs)

func set_suspended(flag: bool):
	host_suspended = flag
	if flag:
		stop_pending()
		if sea and sea.playing: sea.stop()
		for voice in pool: voice.stop()
	elif last_prefs != null:
		configure(last_prefs)

func configure(prefs):
	last_prefs = prefs
	enabled = prefs.sound
	var can_play = enabled and audio_active and not host_suspended and (not gesture_required or audio_unlocked)
	if can_play and prefs.water:
		if not sea.playing: sea.play()
	else: sea.stop()
	if not can_play:
		stop_pending()
		for voice in pool: voice.stop()

func play(key, db=-9., pitch=1., offset=0.):
	if not enabled or not audio_active or host_suspended or (gesture_required and not audio_unlocked): return
	var v = pool[cursor]
	cursor = (cursor+1)%pool.size()
	v.stream = clip(key)
	v.pitch_scale = pitch if key in ["pluck","chord","chime","horn"] else pitch*randf_range(.985,1.015)
	v.volume_db = db
	v.play(offset)

func slide(pitch=1.,volume=-7.):
	paper = (paper+1)%4
	play("cardSlide"+str(paper+1),volume,pitch,SLIDE_START[paper])

func wave_mix(energy, busy):
	if not sea or not sea.playing:return
	# Volume-only ducking also works with the Web sample playback backend.
	var target=-32.0-4.5*clampf(float(energy),0.,1.)-(2.0 if busy else 0.0)
	sea.volume_db=lerpf(sea.volume_db,target,.1)

func thunder(power:=1.0):
	var p=clampf(power,.6,1.6)
	play("boom",-10.+3.5*(p-1.),.98-.08*(p-1.))
	play("crack",-14.+3.*(p-1.),1.05)
	play("drum",-10.,.88)
	play("splash_07",-19.,.63)

func breakthrough(level: int):
	play("shatter",-10.,1.06)
	play("chime",-9.,1.0)
	play("impactBell_heavy_000",-13.,1.18)
	play("splash_04",-16.,1.08)
	schedule_play(.055,"chime",-8.,1.49831)
	if level>=2:
		play("drum",-10.,.94)

func windup_riser(tier: int, cleared: bool):
	if cleared or tier>=1:
		play("riser",-13.+minf(float(tier),3.)*1.5,.95+float(tier)*.08)

func milestone(level: int):
	var base=NOTES[mini(level+2,NOTES.size()-1)]
	play("pluck",-12.+minf(float(level),3.),base)
	play("impactGlass_light_001",-14.+minf(float(level),3.),1.+level*.12)
	if level>=2:
		play("chime",-11.,1.25992)
		play("drum",-11.,.96-.08*level)
		play("splash_01",-14.+level,.95)
		play("crack",-16.+level,.95+level*.08)
	if level>=3:
		play("boom",-9.,.9)
		play("chime",-10.,1.68179)
		play("splash_07",-12.,.82)
		play("impactBell_heavy_000",-16.,1.25-.06*level)
	if level>=4:
		play("horn",-11.,1.0)
		play("chime",-9.,2.0)

func aftershock():
	play("boom",-8.,.82)
	play("horn",-10.,1.0)
	play("splash_07",-10.,.72)
	play("crack",-11.,1.18)
	play("impactBell_heavy_000",-13.,1.42)
	play("chord",-12.,1.5)

func can_play_cat(cat: String, min_gap_ms: int) -> bool:
	var now=Time.get_ticks_msec()
	var prev=int(last_play_time.get(cat,-9999))
	if now-prev<min_gap_ms:return false
	last_play_time[cat]=now
	return true

func reward(tier, intense:=false):
	stop_pending()
	play("drum",-7.5+tier*.8,1.18-.11*tier)
	play("impactWood_light_001",-12.,.8-.08*tier)
	if tier>0:
		play("chord",-11.+tier*.8,1.)
		play("impactBell_heavy_000",-18.+tier*1.4,1.32-.08*tier)
		play("splash_04",-22.+tier*2.2,.98)
	if tier>=2:
		play("chord",-14.+tier*.8,2.)
		play("boom",-8.5+tier*.7,.92-.05*tier)
		play("splash_07",-14.+tier*.8,.78)
		play("crack",-16.+tier*.8,1.02)
	if tier>=3 or intense:
		play("horn",-9.5,1.0)
		play("chime",-9.5,2.0)
		play("chord",-11.,2.5)
		play("splash_01",-11.,.85)
		play("impactBell_heavy_000",-11.,1.06)

func clear_fanfare(tier: int, is_victory:=false):
	stop_pending()
	play("impactBell_heavy_000",-9.,1.02)
	play("shatter",-11.,1.15)
	play("drum",-7.5,.88)
	play("chime",-8.5,1.0)
	schedule_play(.048,"chime",-8.0,1.25992)
	schedule_play(.096,"chime",-7.5,1.49831)
	schedule_play(.144,"chime",-6.5,2.0)
	schedule_play(.144,"chord",-8.0,1.0)
	schedule_play(.144,"chipLay1",-11.5,1.35,.04)
	if tier>=2 or is_victory:
		schedule_play(.195,"chime",-7.0,2.24492)
		schedule_play(.195,"horn",-9.0,1.0)

func deposit(tier):
	play("chipLay1",-13.,1.25,.04)
	play("pluck",-17.,2. if tier>0 else 1.5)

func pulse(step,index,rapid=false,surge=1.0):
	var src=step.get("source")
	var id=step.get("id")
	var deg=index
	var oct=floori(float(deg)/5.0)
	var note=minf(3.35,PENT[deg%5]*pow(2.0,minf(2.4,float(oct)*.65)))
	if surge>=1.5:
		note=minf(3.6,note*(1.0+minf(.16,log(surge)*.07)))
	var level=-5.5 if rapid else -1.5
	if index==0 and not src:
		play("impactWood_light_000",-12.,.81)
		play("drum",-13.,1.59)
		return
	if src:
		if can_play_cat("gear",42):
			if last_hit==src:
				play("metalClick",-16.+level,1.14,.074)
			elif src in ["glass","light","bottle","star","twins","mirror","lantern","beacon"]:
				play("impactGlass_light_000",-14.+level,.96)
			elif src in ["helm","owl","rope","sail","net","hook","sharkfin","cask"]:
				play("impactWood_light_000",-12.5+level,.82)
			else:
				play("impactMetal_medium_000",-15.+level,1.05)
	elif id!=null:
		if can_play_cat("card",45):
			play("impactWood_light_00"+str(index%2),-19.+level,.78+.16*minf(note,2.5))
	elif step.name in ["破浪","乘风","雷鸣炮","五件齐鸣"]:
		if can_play_cat("surge",55):
			play("splash_01",-19.,1.17)
			play("drum",-12.,1.14)
			play("boom",-13.,1.06)
	else:
		if can_play_cat("card",45):
			play("impactGlass_light_001",-20.+level,1.11)
	if surge>=1.5 and can_play_cat("surge",55):
		play("impactBell_heavy_000",-18.+level+minf(surge,3.5),1.48)
		if surge>=2.5 and not rapid:
			play("crack",-16.5,1.18)
	if (index>=10 or surge>=2.0) and can_play_cat("chime",55):
		play("chime",-21.+level+minf(surge,2.5),minf(2.6,note*.62))
	last_hit=src if src else ""
	if can_play_cat("pluck",38):
		play("pluck",-17.+level,note)

func fade_out():
	audio_active=false
	stop_pending()
	var fade=create_tween().set_parallel()
	fade.tween_interval(.12)
	for voice in pool+[sea]:
		if voice.playing:fade.tween_property(voice,"volume_db",-65.,.115)
	await fade.finished
	sea.stop()
	for voice in pool:voice.stop()

func _exit_tree():
	stop_pending()
	sea.stop()
	for voice in pool:voice.stop()
	samples.clear()
