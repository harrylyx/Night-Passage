extends Node

# One voice per transient keeps the paper tail audible beneath the next card.
var pool: Array[AudioStreamPlayer] = []
var sea: AudioStreamPlayer
var samples = {}
var enabled = true
var cursor = 0
var paper = 0
var last_hit = ""
var audio_active = true
const NOTES = [1.,1.12246,1.25992,1.49831,1.68179,2.,2.24492,2.51984]
const SLIDE_START = [.142,.053,.063,.092]

func _ready():
	audio_active = DisplayServer.get_name()!="headless"
	for i in 18:
		var voice = AudioStreamPlayer.new()
		add_child(voice)
		pool.append(voice)
	samples["drum"]=tone("drum",.28)
	samples["pluck"]=tone("pluck",.22)
	samples["chord"]=tone("chord",.86)
	samples["boom"]=tone("boom",.48)
	samples["crack"]=tone("crack",.22)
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
		var envelope=minf(1.,t*800.)*minf(1.,(count-i)/240.)
		data.encode_s16(i*2,roundi(32767.*value*envelope))
	wav.data=data
	return wav

func clip(key):
	if not samples.has(key):
		samples[key] = load("res://sounds/"+key+(".wav" if key=="riffle" else ".ogg"))
	return samples[key]

func configure(prefs):
	enabled = prefs.sound
	if enabled and prefs.water and audio_active:
		if not sea.playing: sea.play()
	else: sea.stop()
	if not enabled:
		for voice in pool: voice.stop()

func play(key, db=-9., pitch=1., offset=0.):
	if not enabled or not audio_active: return
	var v = pool[cursor]
	cursor = (cursor+1)%pool.size()
	v.stream = clip(key)
	v.pitch_scale = pitch if key in ["pluck","chord"] else pitch*randf_range(.985,1.015)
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

func milestone(level: int):
	var base=NOTES[mini(level+2,NOTES.size()-1)]
	play("pluck",-12.+minf(float(level),3.),base)
	play("impactGlass_light_001",-14.+minf(float(level),3.),1.+level*.12)
	if level>=2:
		play("drum",-11.,.96-.08*level)
		play("splash_01",-14.+level,.95)
		play("crack",-16.+level,.95+level*.08)
	if level>=3:
		play("boom",-9.,.9)
		play("splash_07",-12.,.82)
		play("impactBell_heavy_000",-16.,1.25-.06*level)

func aftershock():
	play("boom",-8.,.82)
	play("splash_07",-10.,.72)
	play("crack",-11.,1.18)
	play("impactBell_heavy_000",-13.,1.42)
	play("chord",-12.,1.5)

func reward(tier, intense:=false):
	play("drum",-10.+tier,1.26-.13*tier)
	play("impactWood_light_001",-12.,.8-.08*tier)
	play("pluck",-16.,1.)
	if tier>0:
		play("chord",-13.+tier,1.)
		play("impactBell_heavy_000",-21.+tier*1.7,1.37-.09*tier)
		play("splash_04",-22.+tier*2.2,.98)
	if tier>=2:
		play("chord",-17.+tier,2.)
		play("boom",-10.+tier*.8,.94-.06*tier)
		play("splash_07",-14.+tier*.8,.78)
		play("crack",-16.+tier*.8,1.02)
	if tier>=3 or intense:
		play("chord",-12.,2.5)
		play("splash_01",-11.,.85)
		play("impactBell_heavy_000",-13.,1.1)

func deposit(tier):
	play("chipLay1",-14.,1.25,.04)
	play("pluck",-18.,2. if tier>0 else 1.5)

func pulse(step,index,rapid=false,surge=1.0):
	var src=step.get("source")
	var id=step.get("id")
	var note=NOTES[index%NOTES.size()]
	if index>=NOTES.size():note*=1.0 if index<NOTES.size()*2 else 1.25
	var level=-4. if rapid else 0.
	if index==0 and not src:
		play("impactWood_light_000",-12.,.81)
		play("drum",-14.,1.59)
		return
	if src:
		if last_hit==src:
			play("metalClick",-16.+level,1.14,.074)
		elif src in ["glass","light","bottle","star","twins","mirror","lantern","beacon"]:
			play("impactGlass_light_000",-16.+level,.95)
		elif src in ["helm","owl","rope","sail","net","hook","sharkfin","cask"]:
			play("impactWood_light_000",-14.+level,.8)
		else:
			play("impactMetal_medium_000",-17.+level,1.04)
	elif id!=null:
		play("impactWood_light_00"+str(index%2),-17.+level,.75+.18*note)
	elif step.name in ["破浪","乘风","雷鸣炮","五件齐鸣"]:
		play("splash_01",-20.,1.17)
		play("drum",-13.,1.14)
		play("boom",-14.,1.06)
	else:
		play("impactGlass_light_001",-20.+level,1.11)
	if surge>=1.5:
		play("impactBell_heavy_000",-20.+level+minf(surge,4.),1.45)
		if surge>=2.5 and not rapid:
			play("crack",-17.,1.18)
	last_hit=src if src else ""
	play("pluck",-15.+level,note)

func fade_out():
	audio_active=false
	var fade=create_tween().set_parallel()
	fade.tween_interval(.12)
	for voice in pool+[sea]:
		if voice.playing:fade.tween_property(voice,"volume_db",-65.,.115)
	await fade.finished
	sea.stop()
	for voice in pool:voice.stop()

func _exit_tree():
	sea.stop()
	for voice in pool:voice.stop()
	samples.clear()
