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
static func wake(t,start,end,bend,progress,tint):
	if progress<=0. or progress>=1.:return
	var tail=clampf(1.65*progress-.65,0.,1.)
	var head=minf(1.,1.65*progress)
	var point=start.bezier_interpolate(bend,bend,end,tail)
	for j in range(1,11):
		var weight=j*.1
		var next=start.bezier_interpolate(bend,bend,end,lerpf(tail,head,weight))
		var light=sin(PI*progress)*weight
		t.rule(point,next,Color(tint,light*.2),8.*weight)
		t.rule(point,next,Color(tint,light),.6+2.2*weight)
		point=next
	t.glint(point,7.*sin(PI*progress),t.CREAM)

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

static func card_hit(t,age,w,tint):
	if age>=.22:return
	var strength=1.-age/.22
	var corner=Vector2(w*.5-7,56)
	for side in [-1,1]:
		var p=corner*Vector2(side,-1)
		t.rule(p,p+Vector2(-side,0)*w*.38,Color(tint,strength),4.)
		t.rule(p,p+Vector2.DOWN*44,Color(tint,strength),4.)
		t.glint(p,9.*strength,t.CREAM)

static func factor(t,text,side,hit,age,wind):
	var tint=t.BLUE if side<0 else MULT
	var pulse=0.
	if hit:
		pulse=exp(-13.*age)*(1.+.6*sin(37.*age))
	var distance=29.+wind*19.-wind*wind*32.
	var scale=Vector2(1.+.15*pulse,1.+.28*pulse)*(1.-.39*wind*wind)
	var p=CENTER+Vector2(side*distance,-5.*pulse+3.*wind)
	t.draw_set_transform(p,0.,scale)
	var x=-184 if side<0 else 0
	var align=HORIZONTAL_ALIGNMENT_RIGHT if side<0 else HORIZONTAL_ALIGNMENT_LEFT
	t.label(text,x,3,184,45,t.INK,t.NUM,align)
	t.label(text,x,0,184,45,tint.lerp(t.CREAM,.56*pulse),t.NUM,align)
	t.normal()

static func total(t,text,age,tier):
	# Strike the whole number on the downbeat. Hold locally, then release the type.
	var a=maxf(0.,age-(.028+.015*tier))
	var push=exp(-14.*a)*cos(32.*a)
	var force=.11+.055*tier
	var width=t.NUM.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,62).x
	var fit=minf(1.,374./maxf(width,1.))
	var scale=Vector2(1.+push*force,1.-.12*push+.19*exp(-13.*a)*sin(32.*a))*fit
	var extent=width*.5*scale.x
	var tilt=sin(55.*a)*exp(-17.*a)*.012*tier
	var pos=CENTER+Vector2(0,5.*push)
	var shine=exp(-5.*a)
	for side in [-1,1]:
		var reach=minf(238.,extent+26.+120.*(1.-exp(-8.*a)))
		var start=pos+Vector2(side*(extent+11.),0)
		var end=pos+Vector2(side*reach,0)
		if reach>extent+16.:
			t.rule(start,end,Color(t.GOLD,.48+.42*shine),1.25)
			t.jewel(start,4.5,t.GOLD)
			t.glint(end,3.+7.*shine,t.CREAM)
		if tier>0:
			sparks(t,CENTER+Vector2(side*minf(158.,width*fit*.5),0),a,t.GOLD,4+tier*3,38.+tier*11.)
	t.draw_set_transform(pos,tilt,scale)
	var x=-width*.5-2.
	t.label(text,x,5,width+4,62,t.INK,t.NUM)
	t.label(text,x,2,width+4,62,Color("a85921"),t.NUM)
	t.label(text,x,0,width+4,62,t.GOLD.lerp(t.CREAM,.22+.78*shine),t.NUM)
	t.normal()
