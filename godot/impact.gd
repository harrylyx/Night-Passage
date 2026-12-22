extends RefCounted

# All poses are local to the drawing pass. The hand's input rectangles never travel.
const THROW = .18
const STAGGER = .014
const BANK = .18
const CENTER = Vector2(270,474)
const MULT = Color("ffac7e")

static func seat(index,count,width,played):
	var spacing=minf(122. if played else 78.,496./count)
	var lane=index-(count-1)*.5
	var size=minf(1. if played else .63,(spacing-7.)/width)
	var y=682.+lane*lane*2.5 if played else 838.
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
	var p=clampf(power,.8,2.2)
	for j in range(1,11):
		var weight=j*.1
		var next=start.bezier_interpolate(bend,bend,end,lerpf(tail,head,weight))
		var light=sin(PI*progress)*weight
		t.rule(point,next,Color(tint,light*(.18+.08*p)),(8.+.45*p*4.)*weight)
		t.rule(point,next,Color(tint,minf(1.,light*p)),(.6+2.2*weight)*(.85+.25*p))
		if p>1.25:
			t.rule(point,next,Color(t.CREAM,light*.65*minf(1.,p-1.)),1.1*weight)
		point=next
	t.glint(point,(7.+3.5*(p-1.))*sin(PI*progress),t.CREAM)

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

# Breaking sea waves and billowing foam crests that rise out of the score band based on multiplier.
static func wave_crests(t,rect: Rect2,clock: float,heat: float,m_scale: float):
	var power=clampf(maxf(heat,m_scale*.9),0.,1.)
	if power<=.05:return
	var intensity=clampf((power-.05)/.95,0.,1.)
	var deep_teal=Color("0e7c8f")
	var bright_cyan=Color("58eef2")
	var foam_white=Color("ecfeff")
	var crest_gold=Color("ffd980")
	var base_y=rect.position.y+8.
	var segs=26
	# Two staggered rolling wave silhouettes rising above the top horizon line.
	for layer in 2:
		var pts=PackedVector2Array()
		var back=layer==0
		var amp=lerpf(5.,44. if back else 30.,intensity)
		var speed=(2.2 if back else 3.2)+intensity*3.0
		var phase=(1.7 if back else 0.0)
		var freq=2.6 if back else 3.8
		pts.append(Vector2(rect.position.x,base_y+4.))
		for i in segs+1:
			var u=float(i)/float(segs)
			var x=lerpf(rect.position.x,rect.end.x,u)
			var edge=0.55+0.65*pow(absf(u-.5)*2.,1.2)
			var s1=pow(maxf(0.,sin(u*TAU*freq-clock*speed+phase)*.5+.5),1.35)
			var s2=sin(u*TAU*(freq*1.8)+clock*speed*.7+phase)*.5+.5
			var h=amp*(.28+.62*s1+.24*s2)*edge
			pts.append(Vector2(x,base_y-h))
		pts.append(Vector2(rect.end.x,base_y+4.))
		var fill=deep_teal.lerp(bright_cyan,.25 if back else .55)
		t.draw_colored_polygon(pts,Color(fill,(.18 if back else .24)+intensity*(.20 if back else .24)))
		# Curling crest highlights and layered foam bubble plumes on peaks.
		if not back:
			var line_col=bright_cyan.lerp(foam_white,.55+intensity*.35)
			for i in range(1,segs):
				t.draw_line(pts[i],pts[i+1],Color(line_col,.35+.50*intensity),1.8+2.4*intensity,true)
			var peak_count=int(lerpf(4.,9.,intensity))
			for p_i in peak_count:
				var pu=(float(p_i)+.5)/float(peak_count)+sin(clock*1.4+p_i*2.1)*.03
				var px=lerpf(rect.position.x+20.,rect.end.x-20.,clampf(pu,.04,.96))
				var pedge=0.58+0.62*pow(absf(pu-.5)*2.,1.15)
				var ps=pow(maxf(0.,sin(pu*TAU*freq-clock*speed)*.5+.5),1.25)
				var py=base_y-amp*(.32+.62*ps)*pedge
				var foam_r=lerpf(3.2,14.5,maxf(m_scale,intensity*.85))*(.68+.52*ps)
				var fcol=foam_white.lerp(crest_gold,smoothstep(.58,.96,power)*.32)
				# Main curling crest puffs (3-5 overlapping bubbles).
				var puffs=3 if foam_r<7.5 else 5
				for j in puffs:
					var spread=(float(j)-float(puffs-1)*.5)*foam_r*.78
					var lift=-sin(float(j+1)/float(puffs+1)*PI)*foam_r*.48
					var rr=foam_r*(.55+.45*sin(float(j+1)/float(puffs+1)*PI))
					t.draw_circle(Vector2(px+spread,py+lift),rr,Color(bright_cyan,.24+.28*intensity))
					t.draw_circle(Vector2(px+spread,py+lift-.8),rr*.76,Color(fcol,.46+.44*intensity))
					if rr>4.5:
						t.draw_circle(Vector2(px+spread-rr*.22,py+lift-rr*.26),rr*.28,Color(Color.WHITE,.62*intensity))
				# Curling droplet tip leaping off large crests.
				if intensity>.28:
					var dir_x=1. if p_i%2==0 else -1.
					var tip=Vector2(px+dir_x*(foam_r*1.15+sin(clock*5.+p_i)*3.),py-foam_r*(.75+.55*intensity))
					t.draw_circle(tip,maxf(1.6,foam_r*.26),Color(fcol,.72*intensity))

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

static func draw_bolt(t,pts: PackedVector2Array,alpha: float,tint: Color,width:=3.0):
	if alpha<=.01 or pts.size()<2:return
	var outer=Color(tint,alpha*.32)
	var mid=Color(tint.lerp(t.CREAM,.35),alpha*.82)
	var core=Color(t.CREAM,alpha)
	for i in pts.size()-1:
		t.draw_line(pts[i],pts[i+1],outer,width*3.6,true)
		t.draw_line(pts[i],pts[i+1],mid,width*1.6,true)
		t.draw_line(pts[i],pts[i+1],core,maxf(1.,width*.65),true)

static func draw_ring(t,center: Vector2,radius: float,thickness: float,alpha: float,tint: Color,aspect:=0.42):
	if alpha<=.01 or radius<=2.:return
	var segs=40
	var prev=center+Vector2(radius,0.)
	var col=Color(tint,alpha)
	var hi=Color(t.CREAM,alpha*.75)
	for i in range(1,segs+1):
		var ang=TAU*float(i)/float(segs)
		var next=center+Vector2(cos(ang)*radius,sin(ang)*radius*aspect)
		t.draw_line(prev,next,col,thickness,true)
		if thickness>2.5:
			t.draw_line(prev,next,hi,thickness*.35,true)
		prev=next

static func draw_rays(t,center: Vector2,age: float,tier: int,heat: float):
	if tier<=0 and heat<.2:return
	var dur=.42+.18*float(tier)
	if age<0. or age>=dur:return
	var u=age/dur
	var fade=pow(1.-u,1.65)
	var count=8+tier*3
	if heat>=.92:count=16
	var spin=age*(.55+.45*heat)
	var length=lerpf(95.,360.+90.*heat,1.-pow(1.-u,3.))
	var spread=.055+.035*heat
	var base_tint=Color("5ef2ff").lerp(t.GOLD,.42)
	for i in count:
		var ang=spin+TAU*float(i)/float(count)
		var len_i=length*(.72 if i%2 else 1.08)
		var dir=Vector2(cos(ang),sin(ang))
		var side=Vector2(-dir.y,dir.x)
		var p1=center+dir*18.
		var p2=center+dir*len_i+side*(len_i*spread)
		var p3=center+dir*len_i-side*(len_i*spread)
		var alpha=(.11+.14*heat+.04*float(tier))*fade*(.65 if i%2 else 1.)
		t.draw_colored_polygon(PackedVector2Array([p1,p2,p3]),Color(base_tint,alpha))
	# Central flare star.
	t.glint(center,(26.+28.*heat+10.*float(tier))*fade,Color(t.CREAM,fade*.85))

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
	var scale=Vector2(1.+(.15+.09*h)*pulse,1.+(.28+.14*h)*pulse)*(1.-(.39+.08*h)*wind*wind)
	var jitter=Vector2.ZERO
	if hit and age<.12 and (h>.35 or surge>=1.5):
		var j=(1.-age/.12)*(2.+4.5*h)
		jitter=Vector2(sin(age*290.+side),cos(age*340.))*j
	var p=CENTER+Vector2(side*distance,-5.*pulse+3.*wind)+jitter
	t.xform(p,0.,scale)
	var x=-184 if side<0 else 0
	var align=HORIZONTAL_ALIGNMENT_RIGHT if side<0 else HORIZONTAL_ALIGNMENT_LEFT
	if h>.2 or (hit and pulse>.15):
		var glow_alpha=(.2+.35*h)*maxf(pulse,.38)
		t.label(text,x,1,184,45,Color(hot_tint,glow_alpha),t.NUM,align)
	t.label(text,x,3,184,45,t.INK,t.NUM,align)
	t.label(text,x,0,184,45,hot_tint.lerp(t.CREAM,minf(1.,(.56+.24*h)*pulse)),t.NUM,align)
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
	var pos=CENTER+Vector2(0,5.*push)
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
			sparks(t,CENTER+Vector2(side*minf(158.,width*fit*.5),0),a,t.GOLD,4+tier*3+int(h*4.),38.+tier*11.+h*16.)
	var x=-width*.5-2.
	# Chromatic split for heavy hits (tier >= 2 or high heat).
	if (tier>=2 or h>=.55) and a<.18:
		var split=(1.-a/.18)*(4.+5.5*h)
		var alpha=(1.-a/.18)*(.45+.3*h)
		t.xform(pos+Vector2(-split,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("3ef2ff",alpha),t.NUM)
		t.xform(pos+Vector2(split,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("ffd274",alpha),t.NUM)
	if aftershock_age>=0. and aftershock_age<.14:
		var s2=(1.-aftershock_age/.14)*5.
		t.xform(pos+Vector2(-s2,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("4ef4ff",(1.-aftershock_age/.14)*.6),t.NUM)
		t.xform(pos+Vector2(s2,0),tilt,scale)
		t.label(text,x,0,width+4,62,Color("ffe088",(1.-aftershock_age/.14)*.6),t.NUM)
	t.xform(pos,tilt,scale)
	t.label(text,x,5,width+4,62,t.INK,t.NUM)
	t.label(text,x,2,width+4,62,Color("1c6c7d").lerp(Color("a87424"),.5+h*.25),t.NUM)
	t.label(text,x,0,width+4,62,t.GOLD.lerp(t.CREAM,.22+.78*shine),t.NUM)
	t.normal()
