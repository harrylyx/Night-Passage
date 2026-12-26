extends RefCounted

# Executed only with -- --smoke. Use explicit checks so release exports run them too.
var failures=[]

func check(cond,label):
	if not cond:
		failures.append(label)
		push_error("FAIL "+label)

func check_panel_children(node, label):
	if not is_instance_valid(node):return
	if node is PanelContainer:
		check(node.get_child_count()<=1,"single child in PanelContainer "+label+" ("+node.name+")")
	elif node is Label and node.is_visible_in_tree() and not node.text.is_empty():
		check(node.size.y>=12.0,"label not collapsed "+label+" ("+node.text.left(12)+") h="+str(node.size.y))
	for child in node.get_children():
		check_panel_children(child,label)

func check_glyphs(t):
	# System fonts can hide missing characters on the Mac that fail on Web.
	var server=TextServerManager.get_primary_interface()
	for font in [t.NUM,t.big,t.small]:
		var sample="1.444e27+50×1.5AJQK" if font==t.NUM else "♠A♥5♣J♦K−5…·›×1.444e27"
		var line=TextLine.new()
		line.add_string(sample,font,24)
		var covered={}
		for glyph in server.shaped_text_get_glyphs(line.get_rid()):
			if glyph.index==0 or glyph.advance<=0.:continue
			var face=t.big if font==t.NUM and sample[glyph.start]=="e" else font
			if glyph.font_rid==face.get_rids()[0]:covered[glyph.start]=true
		for i in sample.length():
			check(covered.has(i),"packaged glyph %s in %s"%[sample[i],font.get_font_name()])
	check(t.pages.record_score(300)=="300" and t.pages.record_score(1e11)=="1.000e11","journal score threshold")
	check(t.pages.record_score(9.9999e23)=="1.000e24","journal exponent carry")

# Measure the row of jewels on the rasterized asset. Never capture a viewport.
func check_gear_art(t):
	var subjects={}
	var counts=[0,0,0,0]
	for key in t.meta.relics:
		var tier=int(t.meta.quality[key])
		counts[tier]+=1
		var body=t.GearArt.illustration(key)
		check(not body.is_empty() and not subjects.has(body),"distinct illustration "+key)
		subjects[body]=key
		var picture=Image.new()
		var status=picture.load_svg_from_string(t.Grade.compose(body,tier))
		check(status==OK and not picture.is_empty(),"rasterize "+key)
		if status!=OK or picture.is_empty():continue
		var bounds=picture.get_used_rect()
		check(bounds.position.x>0 and bounds.position.y>0 and bounds.end.x<picture.get_width() and bounds.end.y<picture.get_height(),"icon margin "+key)
		for side in [62,28,24]:
			var small=picture.duplicate()
			small.resize(side,side,Image.INTERPOLATE_LANCZOS)
			var n=0
			var inside=false
			for x in side:
				var pixel=small.get_pixel(x,int(side*84.0/96))
				var bright=pixel.a>.48 and pixel.get_luminance()>.23
				if bright and not inside:n+=1
				inside=bright
			check(n==tier+1,"grade markers %s at %d"%[key,side])
	check(t.gear_stamp("chest",-1)!=t.gear_texture("chest"),"sealed crate has no item grade")
	print("Gear illustrations by quality ",counts)

func check_animation(t,tier):
	var start=t.time
	var phases=[]
	var events=0
	var deposited=false
	var beats=t.visual_beats.size()
	check(t.result_tier==tier,"hand feedback tier")
	while t.phase!="idle" and t.time-start<15.:
		if not phases or phases[-1]!=t.phase:phases.append(t.phase)
		if t.step_index!=events:
			events+=1
			check(t.step_index==events and t.pulse_time==t.time,"one hit per displayed beat")
			var id=t.beat.get("id")
			if id!=null and t.cards.has(int(id)):
				check(t.cards[int(id)].hit==t.pulse_time,"card and score hit together")
		if t.banked:deposited=true
		await t.get_tree().process_frame
	check(phases==["score","windup","crest","collect"] and t.phase=="idle","score phases complete")
	if tier>=2:
		check(t.max_observed_heat>=.5 and t.max_observed_trauma>=.2,"high tier produced heat and shake")
	check(t.particles.is_empty() and t.rings.is_empty() and t.bolts.is_empty() and t.crescents.is_empty() and t.shockwaves.is_empty(),"vfx pools cleared after animation")
	check(t.shake_trauma==0. and t.shake_offset==Vector2.ZERO and t.flash_alpha==0. and not t.shock_rect.visible,"shake and flash cleared after animation")
	check(events==beats and deposited and t.after.is_empty(),"score banked after last beat")
	for c in t.cards.values():check(not c.has("seat") and c.hit<0.,"restore hand pose")
	print("Score animation tier ",tier," | ",events," beats | ",snappedf(t.time-start,.001),"s | peak heat ",snappedf(t.max_observed_heat,.01))

func check_poses(t):
	for width in [93.6,119.5]:
		for n in range(1,6):
			var edge=0.
			for i in n:
				var seat=t.Impact.seat(i,n,width,true)
				var rect=seat*Rect2(-width/2.,-63,width,126)
				check(rect.position.x>edge and rect.end.x<540. and rect.position.y>550. and rect.end.y<757.,"played card bounds")
				edge=rect.end.x
				var rest=Transform2D(0.,Vector2(140,815))
				var hit=t.Impact.pose(rest,seat,1.,i,.07,0.)
				var reset=t.Impact.pose(rest,seat,1.,i,.25,0.)
				check(hit.origin.y<seat.origin.y-15. and reset.is_equal_approx(seat),"card kick and recovery")

func check_market(t):
	var p=t.pages
	var tree=t.get_tree()
	var gold=t.g.coins
	var slot=int(t.state.shop.stockGroups.relic[0])
	var key=t.g.stock[slot].k
	await tree.process_frame
	await tree.process_frame
	var lock=p.list.find_child("Lock%d"%slot,true,false)
	check(lock.size.x>=75 and lock.size.y>=75 and not lock.disabled,"independent lock target")
	lock.pressed.emit()
	check(t.g.coins==gold and t.g.stock[slot].locked and t.state.shop.locked==1,"reserve for free")
	await tree.process_frame
	await tree.process_frame
	p.scroll.scroll_vertical=87
	p.open("inspect_stock",p.gear_offer(key))
	p.footer.find_child("Lock%d"%slot,true,false).pressed.emit()
	check(p.current=="inspect_stock" and t.state.shop.locked==0 and t.g.coins==gold,"unlock in details")
	p.back()
	await tree.process_frame
	await tree.process_frame
	check(p.current=="store" and p.scroll.scroll_vertical==87,"locking in detail preserves shelf position")
	p.open("builds")
	await tree.process_frame
	await tree.process_frame
	var choices=p.list.find_children("Choice*","Button",true,false)
	check(choices.size()==5*t.meta.builds.size() and p.list.size.x<=p.scroll.size.x,"all builds fit the panel")
	for choice in choices:
		var k=str(choice.name).get_slice("_",1)
		var art=choice.find_child("*",true,false)
		check(choice.size.x>=75 and choice.size.y>=75 and art.size.y<=choice.size.y,"build tile bounds "+k)
		check(art.get_child(0).texture==t.gear_texture(k),"shared illustration "+k)
	var top=p.ranked_builds()[0]
	check(top.available>0,"first build offers gear in port")
	var origin=choices[0].name
	choices[0].pressed.emit()
	check(p.current=="inspect_stock" and t.g.coins==gold,"build details without charge")
	p.back()
	await tree.process_frame
	await tree.process_frame
	check(p.current=="builds" and p.list.find_child(origin,true,false).has_focus(),"back to the same build")
	p.back()
	check(p.current=="tools","back to gear management")
	p.open("repair",["enchant",3])
	var index=int(t.state.shop.stockGroups.foil[0])
	var offer=t.g.stock[index]
	var option=p.list.find_child("Effect%d"%offer.k,true,false)
	check(p.list.find_children("Effect*","BaseButton",true,false).size()==6,"all single card effects in one place")
	option.pressed.emit()
	check(p.current=="yard_confirm" and p.arg==["offer",3,index] and t.g.coins==gold and not t.g.deck[3].foil,"offer is only a preview")
	p.back()
	check(p.current=="repair" and p.arg==["enchant",3],"cancel returns to effects")
	p.back()
	check(p.current=="alter" and t.g.coins==gold,"back to selected card")

func run(t):
	var tree=t.get_tree()
	check_glyphs(t)
	check(t.g.seed=="LUNA10" and t.g.status=="play","first run")
	check(t.meta.relics.size()==120,"gear data")
	check_gear_art(t)
	check_poses(t)
	for name in ["hands","deck","settings","tools","journal","map","atlas","tide","credits","scroll","fleet","tutorial"]:
		t.pages.open(name)
		await tree.process_frame
		await tree.process_frame
		check(t.pages.current==name,name)
		check_panel_children(t.pages.container,name)
		if name=="settings":
			check(t.pages.scroll.scroll_deadzone==12,"settings scroll drag enabled")
			for btn in t.pages.list.find_children("*","BaseButton",true,false):
				check(btn.mouse_filter==Control.MOUSE_FILTER_PASS,"settings button allows scroll drag")
	t.pages.open("confirm",["LUNA10",1,0,false])
	await tree.process_frame
	await tree.process_frame
	check_panel_children(t.pages.container,"confirm")
	check(t.engravings.paths.has("scroll"),"scroll engraving icon exists")
	t.pages.close()
	check(t.state.developer==t.rules.dev(),"edition identity")
	check(t.rules.file_path()==("user://developer-voyage.json" if t.rules.dev() else "user://voyage.json"),"edition save namespace")
	if not t.rules.dev():
		t.pages.open("demos")
		check(t.pages.current=="","formal demo UI rejected")
		t.pages.open("lab")
		check(t.pages.current=="","formal equipment lab UI rejected")
		check(t.rules.request("init",["","high"]).has("error"),"formal bridge fixture rejected")
		check(t.rules.request("tryGear",["hook",true]).has("error"),"formal bridge try gear rejected")
	check(t.prefs.guide==true and t.guide_active() and t.is_guide_card(3) and not t.is_guide_card(34),"opening guide active and highlights luna cards")
	t.pick(3)
	t.pick(11)
	check(t.is_scoring_card(11) and not t.is_scoring_card(3),"scoring versus non-scoring badge")
	t.pick(3)
	t.pick(11)
	for i in [3,16,29,11,24,21]:t.pick(i)
	check(t.selection.size()==5 and t.preview.points==300,"first hand")
	t.refresh_actions()
	check(t.guide_play_ready() and t.commands[1].highlight,"opening guide highlights ready play button")
	t.command("pref",["guide",false])
	t.refresh_actions()
	check(not t.guide_active() and not t.commands[1].highlight,"guide toggle disables highlights")
	t.command("pref",["guide",true])
	t.refresh_actions()
	check(t.guide_active() and t.commands[1].highlight and t.selection.size()==5,"guide toggle restores highlights")
	check(t.phase=="idle" and t.target_heat==0. and t.target_mult_scale==0.,"idle selection triggers no wave preview")
	t.pages.open("breakdown")
	check_panel_children(t.pages.container,"breakdown")
	t.pages.close()
	t.submit("play")
	check(t.phase=="score","enter score")
	await check_animation(t,1)
	check(t.g.status=="won" and t.g.coins==10 and t.state.score=="300","settlement")
	t.pages.open("review")
	check_panel_children(t.pages.container,"review")
	check(t.pages.replay_index==0 and t.pages.replay_label.text.contains(t.state.last.steps[0].left+" × "+t.state.last.steps[0].right),"replay first step")
	check(is_instance_valid(t.pages.replay_pin_box) and t.pages.replay_pin_box.get_parent()!=t.pages.list,"replay controls pinned above scroll")
	t.pages.replay_jump(1)
	check(t.pages.replay_index==1 and t.pages.replay_label.text!="","replay direct jump")
	t.pages.replay_move(-1)
	t.pages.replay_move(1)
	check(t.pages.replay_index==1 and t.pages.replay_label.text!= "","replay one step")
	t.pages.replay_toggle()
	check(not t.pages.replay_timer.is_stopped(),"replay play")
	t.pages.replay_toggle()
	check(t.pages.replay_timer.is_stopped(),"replay pause")
	t.command("store")
	check(t.g.status=="store","market")
	await check_market(t)
	for page in [["supplies"],["services"],["yard"],["alter",3],["repair",["temper",3]],["event"],["routes"]]:
		t.pages.open(page[0],page[1] if page.size()==2 else null)
		await tree.process_frame
		check_panel_children(t.pages.container,page[0])
	t.command("buy",[0])
	check(t.g.items==["hook"] and t.g.coins==6,"buy")
	t.pages.open("tools")
	check(t.pages.ranked_builds()[0].owned==1,"recommend equipped gear first")
	check(t.pages.title.text=="船具管理" and t.pages.container.find_children("*","BaseButton",true,false).any(func(b):return b.get("caption")=="离港选航线"),"tools renders inside port tabs")
	t.pages.open("builds")
	await tree.process_frame
	t.pages.inspect_build_gear("chorus","Choice0_chorus")
	await tree.process_frame
	await tree.process_frame
	check(t.pages.current=="inspect_stock" and t.pages.container.size.y<=520.0 and t.pages.footer.global_position.y+t.pages.footer.size.y<=960.0,"inspect_stock modal fits viewport")
	t.pages.open("gear",0)
	t.pages.open("yard_confirm",["mark",3,1])
	await tree.process_frame
	check(t.pages.current=="yard_confirm" and t.g.coins==6 and not t.g.deck[3].get("mark"),"yard confirmation is not a purchase")
	t.pages.back()
	check(t.pages.current=="repair" and t.g.coins==6,"yard cancellation")
	t.pages.open("yard_confirm",["mark",3,1])
	t.command("yard",["mark",3,1],"yard")
	check(t.g.deck[3].mark==1 and t.g.coins==1,"yard")
	t.command("next",["safe"])
	check(t.g.leg==1 and t.g.goal==450 and t.g.status=="play","next")
	if t.rules.dev():
		t.start_session("high")
		check(t.state.practice and t.g.items.size()==5,"practice")
		for id in [31,21,34]:t.pick(id)
		t.submit("discard")
		t.skip()
		check(t.g.throws==2 and t.g.hand.size()==8,"discard")
		for id in [3,16,29,11,24]:t.pick(id)
		check(t.preview.points==21666978,"combo")
		t.flip_boost()
		check(t.preview.points==43333956,"boost")
		t.submit("play")
		await check_animation(t,2)
		check(t.g.status=="won" and t.g.score==43333956 and t.state.last.triggered.size()==5,"animated result")
		check(t.state.log.runs.size()==0 and t.state.log.badges.size()==0,"separate journal")
		t.start_session("single")
		t.pick(16)
		check(t.preview.points==10,"ordinary fixture")
		t.submit("play")
		check(t.result_tier==0 and t.visual_beats.size()<10,"ordinary feedback tier")
		await check_animation(t,0)
		check(t.state.last.points==10,"ordinary exact score")
		t.start_session("long")
		t.pick(0)
		check(t.preview.steps.size()==166,"long fixture 166 steps")
		var points=t.preview.points
		t.submit("play")
		check(t.visual_beats.size()<166 and t.visual_beats[-1].a==t.hand.steps[-1].a and t.visual_beats[-1].b==t.hand.steps[-1].b,"long batch preserves final chips and multiplier")
		await check_animation(t,3)
		check(t.state.last.points==points and t.state.last.steps.size()==166,"long batch preserves rule result and replay")
		check(t.pages.record_score(points)==t.state.last.total and t.state.last.total=="4.411e25","journal matches long score")
		t.start_session(false)
		t.pages.open("lab")
		check(t.pages.current=="lab","developer equipment lab")
		t.pages.lab_filter("hook")
		check(t.pages.lab_results.get_child_count()>0,"developer search")
		var money=t.g.coins
		check(t.command("tryGear",["hook",true],"lab") and "hook" in t.g.items and t.g.coins==money,"developer fit")
		check(t.command("tryGear",["hook",false],"lab") and "hook" not in t.g.items and t.g.coins==money,"developer unfit")
		t.pages.open("builds")
		await tree.process_frame
		t.pages.inspect_build_gear("chorus","Choice0_chorus")
		await tree.process_frame
		await tree.process_frame
		check(t.pages.current=="inspect_stock" and t.pages.container.size.y<=520.0,"developer build inspect fits viewport")
		var fit_btn=t.pages.footer.find_children("*","BaseButton",true,false).filter(func(b):return b.get("caption")=="免费装上")
		check(fit_btn.size()==1,"developer build inspect offers free equip")
		fit_btn[0].emit_signal("pressed")
		await tree.process_frame
		check("chorus" in t.g.items and t.g.coins==money,"developer build inspect equips directly")
		t.command("tryGear",["chorus",false])
		t.pages.open("dev_deck")
		await tree.process_frame
		check(t.pages.current=="dev_deck","developer deck editor opens")
		t.pages.open("dev_card",0)
		await tree.process_frame
		check(t.pages.current=="dev_card" and t.command("devDeck",["suit",0,1],"dev_card",0) and t.g.deck[0].s==1,"developer deck card edit")
	t.start_session(false)
	for id in [11,24]:t.pick(id)
	t.submit("play")
	t.skip()
	for id in [16,3,29,4,17]:t.pick(id)
	t.submit("play")
	check(t.hand.points<t.g.goal and t.result_tier==1,"crossing goal with partial score")
	var start=t.time
	while t.time-start<3.:
		await tree.process_frame
		if t.phase=="windup":break
	check(t.phase=="windup","reach pre-impact hold")
	var key=InputEventKey.new()
	key.keycode=KEY_SPACE
	key.pressed=true
	t._unhandled_key_input(key)
	check(t.phase=="idle" and t.g.score==328 and t.gear_time.is_empty() and t.digits_time<0.,"space skips windup without residual effects")
	check(t.particles.is_empty() and t.rings.is_empty() and t.bolts.is_empty() and t.crescents.is_empty() and t.shockwaves.is_empty() and not t.shock_rect.visible and t.shake_trauma==0. and t.shake_offset==Vector2.ZERO and t.flash_alpha==0. and t.score_heat==0.,"space skips windup without residual vfx")
	t.start_session(false)
	t.command("pref",["sound",false])
	t.command("pref",["calm",true])
	t.pick(16)
	t.submit("play")
	check(t.phase=="idle" and t.g.score==10 and not t.fx.enabled and t.visual_beats.is_empty(),"calm alone skips effects")
	t.command("pref",["calm",false])
	t.command("pref",["fast",true])
	t.pick(int(t.g.hand[0]))
	t.submit("play")
	check(t.phase=="idle" and t.g.round==2,"fast alone skips effects")
	t.command("pref",["calm",true])
	t.command("new",["RIVER25",0,0,false])
	check(t.g.seed=="RIVER25" and not t.fx.enabled and t.prefs.fast and t.prefs.calm,"settings")
	t.pick(int(t.g.hand[0]))
	t.submit("play")
	check(t.phase=="idle","fast/calm skips scoring")
	t.start_session(false)
	for id in [3,16,29,11,24]:t.pick(id)
	t.submit("play")
	t.skip()
	t.command("store")
	var gifts=t.state.shop.gifts.duplicate()
	var money=t.g.coins
	t.pages.open("crate")
	await tree.process_frame
	var hidden=0
	for label in t.pages.list.find_children("*","Label",true,false):
		if label.text.contains("未揭晓"):hidden+=1
	check(hidden==3 and t.g.coins==money,"crate starts sealed and free")
	t.pages.claim_crate(0)
	check(not t.g.crate and t.g.coins==money,"sealed crate cannot charge")
	t.pages.reveal_crate(1)
	check(t.pages.crate_revealed==1 and t.g.coins==money,"reveal one without charging")
	t.pages.back()
	t.pages.open("crate")
	check(t.pages.crate_revealed==1 and t.state.shop.gifts==gifts,"returning to crate keeps reveal and stock")
	t.pages.reveal_crate(3)
	check(t.pages.crate_revealed==3 and t.g.coins==money,"reveal all without charging")
	t.pages.claim_crate(0)
	check(t.g.crate and t.g.items==[gifts[0]] and t.g.coins==money-6,"pay six once for one revealed item")
	check(t.rules.request("supply",["cache",1]).has("error") and t.g.coins==money-6,"second crate claim rejected")
	t.start_session(false)
	for id in [3,16,29,11,24]:t.pick(id)
	t.submit("play")
	t.skip()
	t.command("store")
	t.pages.open("yard")
	await tree.process_frame
	await tree.process_frame
	var deck_grid=t.pages.list.get_node("YardSuit0")
	check(deck_grid.columns==5 and deck_grid.get_child_count()==13,"visual deck grid")
	var first=deck_grid.get_child(0)
	check(first.size.x>=75 and first.size.y>=75 and first.mouse_filter==Control.MOUSE_FILTER_PASS,"large scrollable card target")
	var selected_id=int(first.card.id)
	var before=t.g.deck.size()
	var gold=t.g.coins
	first.pressed.emit()
	check(t.pages.current=="alter" and t.g.deck.size()==before and t.g.coins==gold,"visual card selection does not charge")
	t.pages.open("yard_confirm",["remove",selected_id])
	check(t.g.deck.size()==before and t.g.coins==gold,"removal preview is read-only")
	t.pages.back()
	check(t.pages.current=="alter" and t.g.coins==gold,"removal cancel")
	t.pages.open("yard_confirm",["remove",selected_id])
	t.pages.yard_apply(["remove",selected_id])
	check(t.g.deck.size()==before-1 and t.g.coins==gold-2 and t.g.repairs==1,"confirmed removal costs two once")
	t.pages.open("yard_confirm",["rank",0,14])
	t.pages.yard_apply(["rank",0,14])
	check(t.g.deck[0].r==14 and t.g.coins==gold-5 and t.g.repairs==2,"rank upgrade after removal")
	t.pages.atlas_quality=3
	t.pages.open("atlas")
	await tree.process_frame
	check(t.pages.atlas_count_label.text.contains("当前显示"),"atlas filter count updated")
	t.pages.atlas_quality=-1
	t.pages.open("exchange_confirm",{"slot":0,"index":0,"offer_k":"hook","option":{"old":"hook","sale":2,"finish":0,"balance":5,"tide":0,"ok":false}})
	await tree.process_frame
	check_panel_children(t.pages.container,"exchange_confirm")
	check(t.pages.current=="exchange_confirm","exchange confirm opens without charging")
	t.pages.open("yard_confirm",["remove",0])
	await tree.process_frame
	check_panel_children(t.pages.container,"yard_confirm")
	if not failures:
		print("PASS Godot "+("developer | 10 / 21,666,978 / 43,333,956 | 166 steps" if t.rules.dev() else "formal | no developer commands") + " | 300 | shop | refit | voyage | settings | sealed crate | gear locks | builds | card effects")
	else:print("FAILED ",failures)
	tree.quit(failures.size())
