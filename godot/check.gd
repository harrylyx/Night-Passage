extends RefCounted

# Executed only with -- --smoke. Use explicit checks so release exports run them too.
var failures=[]

func check(cond,label):
	if not cond:
		failures.append(label)
		push_error("FAIL "+label)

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
	check(events==beats and deposited and t.after.is_empty(),"score banked after last beat")
	for c in t.cards.values():check(not c.has("seat") and c.hit<0.,"restore hand pose")
	print("Score animation tier ",tier," | ",events," beats | ",snappedf(t.time-start,.001),"s")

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

func run(t):
	var tree=t.get_tree()
	check(t.g.seed=="LUNA10" and t.g.status=="play","first run")
	check(t.meta.relics.size()==120,"gear data")
	check_poses(t)
	for name in ["hands","deck","settings","tools","journal","map","atlas","tide","credits","scroll","fleet"]:
		t.pages.open(name)
		await tree.process_frame
		check(t.pages.current==name,name)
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
	t.pick(3)
	t.pick(11)
	check(t.is_scoring_card(11) and not t.is_scoring_card(3),"scoring versus non-scoring badge")
	t.pick(3)
	t.pick(11)
	for i in [3,16,29,11,24,21]:t.pick(i)
	check(t.selection.size()==5 and t.preview.points==300,"first hand")
	t.pages.open("breakdown")
	t.pages.close()
	t.submit("play")
	check(t.phase=="score","enter score")
	await check_animation(t,1)
	check(t.g.status=="won" and t.g.coins==10 and t.state.score=="300","settlement")
	t.pages.open("review")
	check(t.pages.replay_index==0 and t.pages.replay_label.text.contains(t.state.last.steps[0].left+" × "+t.state.last.steps[0].right),"replay first step")
	t.pages.replay_move(1)
	check(t.pages.replay_index==1 and t.pages.replay_label.text!= "","replay one step")
	t.pages.replay_toggle()
	check(not t.pages.replay_timer.is_stopped(),"replay play")
	t.pages.replay_toggle()
	check(t.pages.replay_timer.is_stopped(),"replay pause")
	t.command("store")
	check(t.g.status=="store","market")
	for page in [["supplies"],["buy",int(t.state.shop.stockGroups.foil[0])],["services"],["yard"],["alter",3],["repair",["temper",3]],["event"],["routes"]]:
		t.pages.open(page[0],page[1] if page.size()==2 else null)
		await tree.process_frame
	t.command("buy",[0])
	check(t.g.items==["hook"] and t.g.coins==6,"buy")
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
		check(t.preview.points==14444652,"combo")
		t.flip_boost()
		check(t.preview.points==28889304,"boost")
		t.submit("play")
		await check_animation(t,2)
		check(t.g.status=="won" and t.g.score==28889304 and t.state.last.triggered.size()==5,"animated result")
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
		t.start_session(false)
		t.pages.open("lab")
		check(t.pages.current=="lab","developer equipment lab")
		t.pages.lab_filter("hook")
		check(t.pages.lab_results.get_child_count()>0,"developer search")
		var money=t.g.coins
		check(t.command("tryGear",["hook",true],"lab") and "hook" in t.g.items and t.g.coins==money,"developer fit")
		check(t.command("tryGear",["hook",false],"lab") and "hook" not in t.g.items and t.g.coins==money,"developer unfit")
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
	if not failures:
		print("PASS Godot "+("developer | 10 / 14,444,652 / 28,889,304 | 166 steps" if t.rules.dev() else "formal | no developer commands") + " | 300 | shop | refit | voyage | settings | sealed crate")
	else:print("FAILED ",failures)
	tree.quit(failures.size())
