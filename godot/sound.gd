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

func _ready():
	audio_active = DisplayServer.get_name()!="headless"
	for i in 18:
		var voice = AudioStreamPlayer.new()
		add_child(voice)
		pool.append(voice)
	sea = AudioStreamPlayer.new()
	add_child(sea)
	sea.stream = clip("loop_water_01")
	sea.stream.loop = true
	sea.volume_db = -32
	sea.pitch_scale = 0.82
	for name in ["cardFan1","cardShove2","cardPlace2","cardSlide1","cardSlide2","cardSlide3","cardSlide4","impactWood_light_000","impactWood_light_001","chipLay1","impactMetal_medium_000","splash_04","splash_01","splash_07","impactBell_heavy_000","impactGlass_light_000","impactGlass_light_001"]:
		clip(name)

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

func play(key, db=-9., pitch=1.):
	if not enabled or not audio_active: return
	var v = pool[cursor]
	cursor = (cursor+1)%pool.size()
	v.stream = clip(key)
	v.pitch_scale = pitch*randf_range(.977,1.023)
	v.volume_db = db
	v.play()

func slide(pitch=1.,volume=-7.):
	paper = (paper+1)%4
	play("cardSlide"+str(paper+1),volume,pitch)

func wave_mix(energy, busy):
	if not sea or not sea.playing:return
	# Volume-only ducking also works with the Web sample playback backend.
	var target=-32.0-4.5*clampf(float(energy),0.,1.)-(2.0 if busy else 0.0)
	sea.volume_db=lerpf(sea.volume_db,target,.1)

func thunder():
	play("impactWood_light_001",-14.,.46)
	play("splash_07",-17.,.53)
	play("metalLatch",-20.,.79)

func reward(tier,won):
	if tier>=2:
		play("impactBell_heavy_000",-12. if tier==3 else -16.,1.12 if tier==3 else 1.36)
		play("splash_01",-20.,.9)
	elif won:
		play("metalClick",-15.,1.34)
		play("chipLay1",-16.,1.17)
	else:play("chipLay1",-22.,1.03)

func pulse(step, index):
	var src = step.get("source")
	var id = step.get("id")
	var note = [1.,1.12246,1.25992,1.49831,1.68179][index%5]
	if src:
		var same = last_hit == src
		last_hit = src
		if same:
			play("metalClick",-21.,note*.89)
		elif src in ["glass","light","bottle","star","twins","mirror","lantern","beacon"]:
			play("impactGlass_light_000",-17.,note*.84)
			play("impactWood_light_001",-22.,.8)
		elif src in ["helm","owl","rope","sail","net","hook","sharkfin","cask"]:
			play("impactWood_light_000",-16.,note*.63)
			play("metalClick",-16.,note*.87)
		else:
			play("impactMetal_medium_000",-17.,note*.81)
			play("chipsCollide2",-21.,1.08)
	elif id != null:
		play("chipLay1",-16.,.84*note)
		play("impactWood_light_00"+str(index%2),-22.,.73*note)
	elif step.name in ["破浪","乘风","五件齐鸣"]:
		play("splash_01",-15.,note*.77)
		play("impactGlass_light_001",-15.,.81*note)
	else:
		play("impactGlass_light_001",-20.,.7*note)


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
