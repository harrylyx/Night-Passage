shader_type canvas_item;
render_mode unshaded;

uniform float clock;
uniform float swell;
uniform float front;
uniform float gold;
uniform float impact;
uniform float strength;
uniform float quiet = 0.2;
uniform float heat = 0.0;
uniform float mult_scale = 0.0;
uniform float flash = 0.0;
uniform float windup = 0.0;
uniform bool distant;

float noise(vec2 p) {
	vec2 a = fract(p*vec2(.1031,.1030));
	a += dot(a,a.yx+33.33);
	return fract((a.x+a.y)*a.x);
}
float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f*f*(3.0-2.0*f);
	float a = noise(i);
	float b = noise(i+vec2(1.0,0.0));
	float c = noise(i+vec2(0.0,1.0));
	float d = noise(i+vec2(1.0,1.0));
	return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}
float fbm(vec2 p) {
	float v = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 3; i++) {
		v += amp * vnoise(p);
		p = p * 2.07 + vec2(1.7, 9.2);
		amp *= 0.5;
	}
	return v;
}
float ridge(float d, float w) {
	return 1.-smoothstep(w*.22,w,abs(d));
}
float gauss(float x) { return exp(-x*x); }

void fragment() {
	float x=UV.x;
	float y=UV.y;
	float t=clock;
	float surge = clamp(max(heat, mult_scale * 0.85), 0.0, 1.0);
	float u=x-front;
	float crest=gauss(u*6.7);
	float wake=gauss((u+.18)*6.0);
	float k=(swell + surge * 0.65)*(crest-.38*wake);
	float steep_w1 = pow(0.5 + 0.5 * sin(x * (8.1 + surge * 2.2) - t * (1.9 + surge * 1.4)), 1.0 + surge * 0.85) * 2.0 - 1.0;
	float steep_w2 = sin(x * (14.0 + surge * 3.5) + t * (1.45 + surge * 1.1));
	float h=(.615 - .22 * surge)+(.068 + .075 * surge)*steep_w1+(.035 + .035 * surge)*steep_w2+(.009 + .012 * surge)*sin(x*36.-t*(2.1+surge*1.2))-.255*k;
	float rip=(.006 + .005 * surge)*sin(77.*x-(4.7+surge*2.)*t)+(.003 + .003 * surge)*sin(156.*x+5.7*t);
	vec3 foam=mix(vec3(.78,1.,.98),vec3(1.,.96,.78),gold * .55);
	vec3 tide=mix(vec3(.043,.67,.71),vec3(.18,.88,.94),clamp(gold * .4 + surge * .6, 0.0, 1.0));
	if (distant) {
		float storm = clamp(swell + heat * 0.65 + mult_scale * 0.35, 0.0, 1.4);
		float lift=storm*(.10+.26*gauss((x-front)*4.8));
		float level=.56-lift+(.067+storm*.11)*sin(x*(11.+storm*2.)+t*(1.8+storm*.65))
			+(.017+storm*.026)*sin(x*46.-t*(2.3+storm*1.2))+rip*3.;
		float d=y-level;
		float glint=noise(floor(vec2(x*63.+sin(27.*y+t),y*21.-t*1.2)));
		float spec=gauss((x-.635+.04*sin(65.*y-t))*12.)*smoothstep(.47,.94,glint);
		vec3 sea=mix(vec3(.043,.245,.327),vec3(.015,.085,.153),smoothstep(0.,.93,d));
		vec3 crest_tint = mix(vec3(.15,.32,.36),vec3(.68,.97,1.0),clamp(storm,0.0,1.0));
		crest_tint = mix(crest_tint, vec3(.98,.92,.72), smoothstep(.65,1.2,storm) * .32);
		sea+=crest_tint*ridge(d,.020+storm*.020)*(0.4+.6*sin(30.*x+2.*t));
		sea+=storm*vec3(.24,.62,.72)*ridge(d-.040-.035*sin(x*33.+t*4.),.026);
		sea+=vec3(.045,.143,.155)*ridge(d+.08*sin(x*18.-t)+.028*sin(x*43.),.021);
		sea+=mix(vec3(.88,.96,.98),vec3(1.0,.91,.64),gold)*spec*(1.-smoothstep(.08,.85,y));
		sea+=vec3(.04,.16,.17)*ridge(d-.13-.039*sin(x*35.+t*2.),.018);
		if (flash > 0.001) {
			sea += vec3(.80,.95,1.0) * flash * (.32 + .55*ridge(d,.06));
		}
		COLOR=vec4(sea,smoothstep(-.02,.022,d));
	} else {
		// Successive contours turn back beneath the crest like an engraved swell.
		vec3 col=vec3(.014,.076,.146)+vec3(.014,.076,.116)*gauss((y-.5)*2.3);
		col+=vec3(.005,.05,.073)*gauss((x-.48)*2.);
		float back=(.55-.14*surge)-(.07+.08*surge)*sin(9.*x+t*(1.5+surge))+(.018+.02*surge)*cos(25.*x-t*2.7)+.013*sin(43.*x+t)-.065*k;
		col+=tide*((.32+.22*surge)*ridge(y-back,.009+.011*surge)+(.24+.16*surge)*ridge(y-back+.024,.006+.008*surge)+(.15+.18*surge)*gauss((y-back)*(12.-4.*surge)));
		float d=y-h-rip;
		col+=tide*(.19+.26*swell+.30*surge)*gauss(d*(8.-2.6*surge));
		col+=tide*(.34+.23*k+.22*surge)*smoothstep(-.005,.005,d)*exp(-(8.-2.5*surge)*max(d,0.));
		float loops=0.;
		for(int i=1;i<=6;i++) {
			float v=float(i);
			float m=x+v*.007+.065*k*v/6.;
			float line=d-(.031+.01*surge)*v-(.011*v*(1.+surge*.7))*sin(14.*m-(2.4+surge)*t+v*.19)-(.013+.008*surge)*sin(31.*m+t+v*.17);
			loops+=ridge(line,.006+.005*surge)*(.21-.023*v)*(.65+.35*sin(v+18.*x-1.4*t));
		}
		col+=foam*(loops+ridge(d,.011+.014*surge)*(.5+.4*k+.5*surge)+(.4+.25*surge)*ridge(d+.019,.006+.008*surge));
		vec2 cell=vec2(x*154.-t*2.,d*39.+t*1.8);
		float seed=noise(floor(cell));
		float bubbles=step(.77-.18*surge,seed)*ridge(length(fract(cell)-.5),.29+.08*surge)*gauss((d+.021)*(15.-6.*surge));
		col+=foam*bubbles*(.43+.65*k+.55*surge);
		col+=foam*gauss((x-front)*(15.-5.*surge))*gauss((d+.026)*(17.-6.*surge))*(swell+surge*.55)*.72;
		// Breaking sea foam billows thicker and higher as multiplier/surge rises.
		if (surge > 0.02) {
			float n1 = fbm(vec2(x * 8.5 - t * (1.2 + surge * 1.4), (y - h) * 6.5 + t * 1.8));
			float n2 = fbm(vec2(x * 16.0 + t * 1.5, (y - h) * 10.0 - t * 2.2));
			float billow = n1 * 0.62 + n2 * 0.38;
			float crest_band = gauss((d + 0.02 * surge) * (9.0 - 4.5 * surge));
			float surf_spray = smoothstep(0.58 - 0.32 * surge, 0.92, crest_band * 0.95 + (billow - 0.38) * (0.45 + 0.55 * surge));
			float center_guard = 1.0 - 0.38 * gauss((x - 0.5) * 3.0) * gauss((y - 0.44) * 3.6);
			vec3 sea_white = vec3(0.92, 0.99, 1.0);
			vec3 sea_cyan = vec3(0.28, 0.93, 0.98);
			vec3 crest_gold = vec3(1.0, 0.90, 0.58);
			vec3 fcol = mix(sea_cyan, sea_white, smoothstep(0.25, 0.82, surf_spray));
			fcol = mix(fcol, crest_gold, smoothstep(0.55, 0.98, surge) * smoothstep(0.55, 0.95, billow) * 0.42);
			col += fcol * surf_spray * center_guard * (0.22 + 0.66 * surge);
			// Deep rolling under-swell shimmer across flanks.
			float flank = 0.55 + 0.55 * pow(abs(x - 0.5) * 2.0, 1.25);
			col += sea_cyan * smoothstep(0.18, 0.95, y) * flank * n2 * surge * 0.24 * center_guard;
		}
		// Pre-impact inward tide pullback during windup.
		if (windup > 0.001) {
			vec2 p = vec2((x - 0.5) * 1.9, (y - 0.45));
			float dist = length(p);
			float pull_r = mix(0.68, 0.09, windup * windup);
			float pull_ring = gauss((dist - pull_r) * 18.0);
			float swirl = 0.5 + 0.5 * sin(atan(p.y, p.x) * 6.0 - t * 14.0 - dist * 18.0);
			vec3 charge = mix(vec3(0.45, 0.94, 1.0), vec3(1.0, 0.88, 0.52), gold * 0.5);
			col += charge * (pull_ring * (0.55 + 0.45 * swirl) + gauss(dist * 3.8) * 0.35) * (0.45 + 0.65 * windup);
		}
		// Two towering runs of whitewater break outwards from the meeting point, plus radial ripple.
		if (impact>0.) {
			float travel=.54*(1.-impact*impact);
			float lead=abs(x-.5)-travel;
			float height=y-.38+.045*sin(16.*x+t);
			float rim=gauss(lead*22.)+.44*gauss((lead+.065)*38.);
			vec3 light=mix(vec3(.34,.92,1.),vec3(.92,.98,.96),surge * .5);
			light=mix(light,vec3(1.,.86,.48),gold * .45);
			col+=strength*impact*light*(.36*gauss(height*4.)*gauss(lead*6.)
				+rim*(.62*gauss(height*10.)+.88*gauss(d*18.)));
			vec2 cp = vec2((x - 0.5) * 1.65, y - 0.42);
			float cr = length(cp);
			float wave_r = 0.92 * (1.0 - impact * impact);
			float shock = gauss((cr - wave_r) * 18.0);
			float burst_core = gauss(cr * (3.6 - 1.3 * surge)) * impact;
			col += light * shock * (0.38 + 0.72 * surge) * impact * strength * 1.65;
			col += mix(light, vec3(0.95, 1.0, 1.0), 0.65) * burst_core * (0.28 + 0.52 * surge);
		}
		col=mix(col,vec3(.01,.054,.11),smoothstep(.68,.97,y)*mix(.95,.62,surge));
		if (flash > 0.001) {
			vec3 fl_col = mix(vec3(0.84, 0.97, 1.0), vec3(1.0, 0.95, 0.80), gold * 0.4);
			col += fl_col * flash * 0.82;
		}
		col*=.83+.17*gauss((x-.5)*3.);
		float show_q = max(quiet, surge * 0.90);
		COLOR=vec4(mix(vec3(.021,.069,.106),col,show_q),1.);
	}
}
