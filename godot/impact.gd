extends RefCounted

# All poses are local to the drawing pass. The hand's input rectangles never travel.
const THROW = .18
const STAGGER = .014
const BANK = .18
const CENTER = Vector2(270,474)
const MULT = Color("ffac7e")

static func seat(index,count,width,played,played_y:=682.0,reserve_y:=838.0):
	var spacing=minf(122. if played else 78.,496./count)
	var lane=index-(count-1)*.5
	var size=minf(1. if played else .63,(spacing-7.)/width)
	var y=played_y+lane*lane*2.5 if played else reserve_y
	return Transform2D(lane*.025 if played else 0.,Vector2.ONE*size,0.,Vector2(270.+lane*spacing,y))

static func pose(rest,seat_pose,age,index,hit,leave):
	var played=index>=0
	var local=age-STAGGER*maxi(index,0)
	var flight=clampf(local/THROW,0.,1.)
	var mix=smoothstep(.08,1.,flight)
	if not played:mix*=1.-smoothstep(0.,.3,leave)
	var lift=sin(PI*flight)
	var pos=rest.origin.lerp(seat_pose.origin,mix)
	var scale=rest.get_scale().lerp(seat_pose.get_scale(),mix)
	var tilt=lerpf(rest.get_rotation(),seat_pose.get_rotation(),mix)
	if played:
		# Pull back, break the wrist, then land flat on the felt.
		pos.y+=11.*sin(PI*minf(flight/.27,1.))-46.*sin(PI*maxf(0.,(flight-.21)/.79))
		tilt+=lift*(.13 if index%2 else -.13)
		scale*=1.+.09*lift
		var land=maxf(0.,local-THROW)
		var slap=sin(land*51.)*exp(-land*24.)
		pos.y+=9.*slap
		scale*=Vector2(1.+.07*slap,1.-.12*slap)
		if leave>0.:
			var u=clampf((leave-.022*index)/.24,0.,1.)
			pos+=Vector2(48.*sin(PI*u)-630.*u*u,84.*u*u-15.*sin(PI*u))
			tilt-=.36*u
			scale*=1.-.46*u
	if hit<.23:
		var kick=sin(minf(hit/.15,1.)*PI)
		var press=exp(-25.*hit)
		pos.y+=4.*press-(18. if played else 10.)*kick
		scale*=Vector2(1.+.08*press+.045*kick,1.-.08*press+.12*kick)
		tilt+=kick*(.058 if index%2 else -.058)
	return Transform2D(tilt,scale,0.,pos)

# Tapered strokes follow a source into the register, then retract from the tail.
static func wake(t,start,end,bend,progress,tint,power:=1.0):
	if progress<=0. or progress>=1.:return
	var tail=clampf(1.65*progress-.65,0.,1.)
	var head=minf(1.,1.65*progress)
	var point=start.bezier_interpolate(bend,bend,end,tail)
	var p=clampf(power,.8,2.0)
	for j in range(1,11):
		var weight=j*.1
		var next=start.bezier_interpolate(bend,bend,end,lerpf(tail,head,weight))
		var light=sin(PI*progress)*weight
		t.rule(point,next,Color(tint,light*(.16+.06*p)),(7.+.35*p*4.)*weight)
		t.rule(point,next,Color(tint,minf(1.,light*p)),(.6+2.0*weight)*(.85+.2*p))
		if p>1.2:
			t.rule(point,next,Color(t.CREAM,light*.6*minf(1.,p-1.)),1.0*weight)
		point=next
	t.glint(point,(6.5+3.*(p-1.))*sin(PI*progress),t.CREAM)

static func sparks(t,origin,age,tint,amount,reach):
	if age<0. or age>=.38:return
	for i in amount:
		var u=minf(age/(.24+.033*(i%5)),1.)
		if u>=1.:continue
		var dir=Vector2.UP.rotated(-1.24+2.48*i/(amount-1.))
		var p=origin+dir*reach*(.55+.45*fmod(i*.618,1.))*(1.-pow(1.-u,3.))+Vector2.DOWN*23.*u*u
		var fade=1.-u*u
		if i%3==1:t.glint(p,4.7*fade,Color(t.CREAM,fade))
		else:t.rule(p,p+dir*(9.*fade),Color(tint,fade),1.8*fade)

static func card_hit(t,age,w,tint,heat:=0.0):
	if age>=.22:return
	var strength=1.-age/.22
	var corner=Vector2(w*.5-7,56)
	var flare=tint.lerp(Color("6ef4ff"),clampf(heat*.55,0.,1.))
	for side in [-1,1]:
		var p=corner*Vector2(side,-1)
		t.rule(p,p+Vector2(-side,0)*w*.38,Color(flare,strength),4.+1.8*heat)
		t.rule(p,p+Vector2.DOWN*44,Color(flare,strength),4.+1.8*heat)
		t.glint(p,(9.+4.5*heat)*strength,t.CREAM)

# Streamlined woodblock sea ribbons with tapered calligraphic crests (no circular bubble blobs).
static func wave_crests(t,rect: Rect2,clock: float,heat: float,m_scale: float):
	var power=clampf(maxf(heat,m_scale*.9),0.,1.)
	if power<=.10:return
	var intensity=clampf((power-.10)/.90,0.,1.)
	var deep_teal=Color("0b5d73")
	var bright_cyan=Color("58eef2")
	var frost=Color("e8feff")
	var gold=Color("ffd980")
	var base_y=rect.position.y+6.
	var segs=36
	for layer in 2:
		var back=layer==0
		var amp=lerpf(6.,38. if back else 26.,intensity)
		var speed=(1.9 if back else 2.8)+intensity*2.4
		var phase=1.8 if back else 0.0
		var freq=2.2 if back else 3.2
		var steep=.24+intensity*.40
		var top_pts=PackedVector2Array()
		var poly=PackedVector2Array()
		poly.append(Vector2(rect.position.x,base_y+4.))
		for i in segs+1:
			var u=float(i)/float(segs)
			var x=lerpf(rect.position.x,rect.end.x,u)
			var env=sin(u*PI)
			var edge_lift=.38+.62*pow(absf(u-.5)*2.,1.1)
			var arg=u*TAU*freq-clock*speed+phase
			var sw=sin(arg+steep*sin(arg))*.5+.5
			var h=amp*(.22+.78*pow(sw,1.25))*(.55+.45*edge_lift)*(.35+.65*env)
			var pt=Vector2(x,base_y-h)
			top_pts.append(pt)
			poly.append(pt)
		poly.append(Vector2(rect.end.x,base_y+4.))
		var fill=deep_teal.lerp(bright_cyan,.18 if back else .42)
		if power>=.72:
			var over=clampf((power-.72)/.28,0.,1.)
			fill=fill.lerp(Color("e4a8ff") if back else Color("ffd980"),over*.34)
		t.draw_colored_polygon(poly,Color(fill,(.15 if back else .20)+intensity*(.14 if back else .22)))
		# Tapered woodblock crest stroke along the upper ridge.
		var edge_col=frost.lerp(gold,smoothstep(.65,1.,power)*.28) if not back else bright_cyan.lerp(frost,.45)
		if power>=.72:
			var over2=clampf((power-.72)/.28,0.,1.)
			edge_col=edge_col.lerp(Color("e4a8ff") if back else Color.WHITE,over2*.55)
		for i in segs:
			var u=(float(i)+.5)/float(segs)
			var taper=pow(sin(u*PI),.75)
			var w=(1.4+3.2*intensity)*taper if not back else (1.0+1.6*intensity)*taper
			if w<.35:continue
			t.draw_line(top_pts[i],top_pts[i+1],Color(edge_col,((.36 if back else .68)+intensity*.28)*taper),w,true)
		# Crisp curling hook strokes leaping off the highest front crests.
		if not back and intensity>.25:
			for i in range(4,segs-3,4):
				if top_pts[i].y<top_pts[i-1].y and top_pts[i].y<=top_pts[i+1].y:
					var p0=top_pts[i]
					var dir_x=1. if i%8==0 else -1.
					var reach=lerpf(10.,34.,intensity)
					var curl_pts=PackedVector2Array([
						p0+Vector2(-dir_x*4.,1.),
						p0+Vector2(dir_x*reach*.45,-reach*.42),
						p0+Vector2(dir_x*reach,-reach*.18)
					])
					for j in 2:
						t.draw_line(curl_pts[j],curl_pts[j+1],Color(edge_col,(.55+.38*intensity)*(1.-j*.35)),(2.6+2.2*intensity)*(1.-j*.42),true)

static func draw_crescent(canvas: CanvasItem,tex: Texture2D,center: Vector2,radius: float,angle: float,stretch: Vector2,alpha: float,tint: Color):
	if alpha<=.01 or not tex:return
	canvas.draw_set_transform(center,angle,stretch)
	var size=Vector2(radius*2.2,radius*1.1)
	canvas.draw_texture_rect(tex,Rect2(-size*.5,size),false,Color(tint,alpha))
	canvas.draw_set_transform(Vector2.ZERO)

static func lightning_points(start: Vector2,end: Vector2,seed_val: float,jitter: float,segments:=8):
	var pts=PackedVector2Array()
	var dir=end-start
	var nrm=Vector2(-dir.y,dir.x).normalized() if dir.length_squared()>.01 else Vector2.RIGHT
	for i in segments+1:
		var u=float(i)/float(segments)
		var p=start.lerp(end,u)
		if i>0 and i<segments:
			var h=sin(seed_val*17.3+float(i)*91.7)*43758.5453
			var rnd=(h-floorf(h))*2.-1.
			p+=nrm*rnd*jitter*sin(PI*u)
		pts.append(p)
	return pts

static func draw_bolt(t,pts: PackedVector2Array,alpha: float,tint: Color,width:=2.0):
	if alpha<=.01 or pts.size()<2:return
	var outer=Color(tint,alpha*.26)
	var mid=Color(tint.lerp(Color("e8feff"),.45),alpha*.78)
	var core=Color(Color.WHITE,alpha)
	for i in pts.size()-1:
		t.draw_line(pts[i],pts[i+1],outer,width*3.2,true)
		t.draw_line(pts[i],pts[i+1],mid,width*1.3,true)
		t.draw_line(pts[i],pts[i+1],core,maxf(.9,width*.55),true)

static func draw_ring(t,center: Vector2,radius: float,thickness: float,alpha: float,tint: Color,aspect:=0.42):
	if alpha<=.01 or radius<=2.:return
	var segs=44
	var prev=center+Vector2(radius,0.)
	var col=Color(tint,alpha)
	var hi=Color(Color("e8feff"),alpha*.72)
	for i in range(1,segs+1):
		var ang=TAU*float(i)/float(segs)
		var next=center+Vector2(cos(ang)*radius,sin(ang)*radius*aspect)
		t.draw_line(prev,next,col,thickness,true)
		if thickness>2.:
			t.draw_line(prev,next,hi,thickness*.32,true)
		prev=next

static func draw_rays(canvas: CanvasItem,glow_tex: Texture2D,center: Vector2,age: float,tier: int,heat: float):
	if tier<=0 and heat<.2:return
	var dur=.42+.18*float(tier)
	if age<0. or age>=dur:return
	var u=age/dur
	var fade=pow(1.-u,1.8)
	var count=8+tier*2
	if heat>=.92:count=14
	var spin=age*(.38+.32*heat)
	var length=lerpf(90.,320.+80.*heat,1.-pow(1.-u,3.))
	var spread=.026+.018*heat
	var base_tint=Color("58eef2").lerp(Color("ffd980"),.35)
	for i in count:
		var ang=spin+TAU*float(i)/float(count)
		var len_i=length*(.66 if i%2 else 1.05)
		var dir=Vector2(cos(ang),sin(ang))
		var side=Vector2(-dir.y,dir.x)
		var p1=center+dir*20.
		var p2=center+dir*len_i+side*(len_i*spread)
		var p3=center+dir*len_i-side*(len_i*spread)
		var alpha=(.06+.09*heat+.03*float(tier))*fade*(.55 if i%2 else 1.)
		canvas.draw_colored_polygon(PackedVector2Array([p1,p2,p3]),Color(base_tint,alpha))
	if glow_tex:
		var gs=(96.+110.*heat+28.*float(tier))*fade
		canvas.draw_texture_rect(glow_tex,Rect2(center-Vector2.ONE*gs*.5,Vector2.ONE*gs),false,Color(Color("e8feff"),fade*.75))

static func draw_arc(t,a: Vector2,b: Vector2,clock: float,heat: float,tint: Color):
	if heat<.18:return
	var seed_val=floorf(clock*24.)*.37
	var pts=lightning_points(a,b,seed_val,6.+10.*heat,7)
	draw_bolt(t,pts,.32+.5*heat,tint,1.4+1.4*heat)

static func factor(t,text,side,hit,age,wind,heat:=0.0,surge:=1.0):
	var tint=t.BLUE if side<0 else MULT
	var h=clampf(heat,0.,1.)
	var hot_tint=tint.lerp(Color("ffd98a") if side>0 else Color("58f2ff"),h*.45)
	var pulse=0.
	if hit:
		pulse=exp(-13.*age)*(1.+.6*sin(37.*age))
		if surge>=1.5:pulse*=1.+minf(.55,(surge-1.)*.22)
	var distance=29.+wind*(19.+8.*h)-wind*wind*(32.+6.*h)
	var raw_w=t.NUM.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,45).x
	var fit=minf(1.0,192.0/maxf(raw_w,1.0))
	var scale=Vector2(1.+(.15+.09*h)*pulse,1.+(.28+.14*h)*pulse)*(1.-(.39+.08*h)*wind*wind)*fit
	var jitter=Vector2.ZERO
	if hit and age<.12 and (h>.35 or surge>=1.5):
		var j=(1.-age/.12)*(1.6+3.2*h)
		jitter=Vector2(sin(age*290.+side),cos(age*340.))*j
	if h>=.72:
		var buzz=(h-.72)*5.0
		jitter+=Vector2(sin(t.display_clock*95.+side),cos(t.display_clock*112.))*buzz
	var center=t.score_center() if t.has_method("score_center") else CENTER
	var p=center+Vector2(side*distance,-5.*pulse+3.*wind)+jitter
	t.xform(p,0.,scale)
	var box_w=maxf(108.0,minf(204.0,raw_w+22.0))
	var x=-box_w if side<0 else 0
	var align=HORIZONTAL_ALIGNMENT_RIGHT if side<0 else HORIZONTAL_ALIGNMENT_LEFT
	if h>.2 or (hit and pulse>.15):
		var glow_alpha=(.16+.28*h)*maxf(pulse,.32)
		t.label(text,x,1,box_w,45,Color(hot_tint,glow_alpha),t.NUM,align)
	for off in [Vector2(-2,0),Vector2(2,0),Vector2(0,-2),Vector2(0,3)]:
		t.label(text,x+off.x,off.y,box_w,45,t.INK,t.NUM,align)
	t.label(text,x,0,box_w,45,hot_tint.lerp(t.CREAM,minf(1.,(.52+.24*h)*pulse)),t.NUM,align)
	t.normal()

static func total(t,text,age,tier,heat:=0.0,aftershock_age:=-9.0):
	# Strike the whole number on the downbeat. Hold locally, then release the type.
	var a=maxf(0.,age-(.028+.015*tier))
	var h=clampf(heat,0.,1.)
	var push=exp(-14.*a)*cos(32.*a)
	var force=.11+.055*tier+.09*h
	var width=t.NUM.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,62).x
	var fit=minf(1.,374./maxf(width,1.))
	var pop=1.
	var extra_shine=0.
	if aftershock_age>=0. and aftershock_age<.36:
		pop=1.+.16*exp(-11.*aftershock_age)*cos(36.*aftershock_age)
		extra_shine=exp(-8.*aftershock_age)*.75
	var scale=Vector2(1.+push*force,1.-.12*push+.19*exp(-13.*a)*sin(32.*a))*fit*pop
	var extent=width*.5*scale.x
	var tilt=sin(55.*a)*exp(-17.*a)*(.012*tier+.014*h)
	var center=t.score_center() if t.has_method("score_center") else CENTER
	var pos=center+Vector2(0,5.*push)
	var shine=minf(1.,exp(-5.*a)+extra_shine)
	for side in [-1,1]:
		var reach=minf(248.,extent+26.+(120.+44.*h)*(1.-exp(-8.*a)))
		var start=pos+Vector2(side*(extent+11.),0)
		var end=pos+Vector2(side*reach,0)
		if reach>extent+16.:
			t.rule(start,end,Color(t.GOLD,.48+.42*shine),1.25+1.1*h)
			t.jewel(start,4.5+2.*h,t.GOLD)
			t.glint(end,3.+(7.+4.*h)*shine,t.CREAM)
		if tier>0:
			sparks(t,center+Vector2(side*minf(158.,width*fit*.5),0),a,t.GOLD,4+tier*3+int(h*4.),38.+tier*11.+h*16.)
	var x=-width*.5-2.
	# Refined chromatic split for heavy hits (tier >= 2 or high heat).
	if (tier>=2 or h>=.55) and a<.16:
		var split=(1.-a/.16)*(2.2+2.3*h)
		var alpha=(1.-a/.16)*(.42+.28*h)
		t.xform(pos+Vector2(-split,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("3ef2ff",alpha),t.NUM)
		t.xform(pos+Vector2(split,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("ffd274",alpha),t.NUM)
	if aftershock_age>=0. and aftershock_age<.14:
		var s2=(1.-aftershock_age/.14)*3.5
		t.xform(pos+Vector2(-s2,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("4ef4ff",(1.-aftershock_age/.14)*.55),t.NUM)
		t.xform(pos+Vector2(s2,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("ffe088",(1.-aftershock_age/.14)*.55),t.NUM)
	t.xform(pos,tilt,scale)
	for off in [Vector2(-2,0),Vector2(2,0),Vector2(0,-2),Vector2(0,5)]:
		t.label(text,x+off.x,off.y,width+4,62,t.INK,t.NUM)
	t.label(text,x,2,width+4,62,Color("1c6c7d").lerp(Color("a87424"),.5+h*.25),t.NUM)
	t.label(text,x,0,width+4,62,t.GOLD.lerp(t.CREAM,.22+.78*shine),t.NUM)
	t.normal()

# Woodblock golden-cyan wave flame ribbon surging along the top of the goal progress bar.
static func bar_flame(t,rect: Rect2,clock: float,intensity: float,sweep_age: float):
	var power=clampf(intensity,0.,1.)
	if power<=.05:return
	var segs=18
	var base_y=rect.position.y+1.
	var gold=Color("ffd980")
	var cyan=Color("6ef6ff")
	var pts=PackedVector2Array()
	var poly=PackedVector2Array()
	poly.append(Vector2(rect.position.x,base_y+4.))
	for i in segs+1:
		var u=float(i)/float(segs)
		var x=lerpf(rect.position.x,rect.end.x,u)
		var env=sin(u*PI)
		var w1=sin(u*TAU*3.0-clock*8.2)*.5+.5
		var w2=sin(u*TAU*5.0+clock*11.4)*.5+.5
		var h=lerpf(3.,15.,power)*(0.25+0.75*pow(w1*.62+w2*.38,1.35))*(0.42+0.58*env)
		var p=Vector2(x,base_y-h)
		pts.append(p)
		poly.append(p)
	poly.append(Vector2(rect.end.x,base_y+4.))
	t.draw_colored_polygon(poly,Color(gold.lerp(cyan,.28),.26+.28*power))
	for i in segs:
		var u=(float(i)+.5)/float(segs)
		var taper=pow(sin(u*PI),.7)
		var stroke_col=gold.lerp(Color.WHITE,.38*taper) if i%3 else cyan.lerp(Color.WHITE,.45)
		t.draw_line(pts[i],pts[i+1],Color(stroke_col,.72+.28*power),maxf(1.,(1.2+2.0*power)*taper),true)
	if sweep_age>=0. and sweep_age<.36:
		var u=sweep_age/.36
		var fade=sin(u*PI)
		var sx=lerpf(rect.position.x,rect.end.x,1.-pow(1.-u,2.4))
		var tail_x=maxf(rect.position.x,sx-56.)
		t.draw_line(Vector2(tail_x,rect.position.y+3.5),Vector2(sx,rect.position.y+3.5),Color(Color("fff8df"),.88*fade),5.5*fade+1.5,true)
		t.glint(Vector2(sx,rect.position.y+3.5),(11.+6.*power)*fade,t.CREAM)
