shader_type canvas_item;
render_mode unshaded;

uniform float clock;
uniform float swell;
uniform float front;
uniform float gold;
uniform float impact;
uniform float strength;
uniform float quiet = 0.2;
uniform bool distant;

float noise(vec2 p) {
	vec2 a = fract(p*vec2(.1031,.1030));
	a += dot(a,a.yx+33.33);
	return fract((a.x+a.y)*a.x);
}
float ridge(float d, float w) {
	return 1.-smoothstep(w*.22,w,abs(d));
}
float gauss(float x) { return exp(-x*x); }

void fragment() {
	float x=UV.x;
	float y=UV.y;
	float t=clock;
	float u=x-front;
	float crest=gauss(u*6.7);
	float wake=gauss((u+.18)*6.0);
	float k=swell*(crest-.38*wake);
	float h=.615+.068*sin(x*8.1-t*1.9)+.035*sin(x*14.0+t*1.45)+.009*sin(x*36.-t*2.1)-.255*k;
	float rip=.006*sin(77.*x-4.7*t)+.003*sin(156.*x+5.7*t);
	vec3 foam=mix(vec3(.72,1.,.94),vec3(1.,.95,.72),gold);
	vec3 tide=mix(vec3(.043,.67,.71),vec3(.08,.8,.81),gold);
	if (distant) {
		float lift=swell*(.10+.26*gauss((x-front)*4.8));
		float level=.56-lift+(.067+swell*.10)*sin(x*11.+t*(1.8+swell*.45))
			+(.017+swell*.019)*sin(x*46.-t*2.3)+rip*3.;
		float d=y-level;
		float glint=noise(floor(vec2(x*63.+sin(27.*y+t),y*21.-t*1.2)));
		float spec=gauss((x-.635+.04*sin(65.*y-t))*12.)*smoothstep(.47,.94,glint);
		vec3 sea=mix(vec3(.043,.245,.327),vec3(.015,.085,.153),smoothstep(0.,.93,d));
		sea+=mix(vec3(.15,.32,.36),vec3(.62,.93,.99),swell)*ridge(d,.020+swell*.013)*(0.35+.65*sin(30.*x+2.*t));
		sea+=swell*vec3(.27,.49,.56)*ridge(d-.040-.035*sin(x*33.+t*4.),.023);
		sea+=vec3(.045,.143,.155)*ridge(d+.08*sin(x*18.-t)+.028*sin(x*43.),.021);
		sea+=vec3(.91,.67,.36)*spec*(1.-smoothstep(.08,.85,y));
		sea+=vec3(.04,.16,.17)*ridge(d-.13-.039*sin(x*35.+t*2.),.018);
		COLOR=vec4(sea,smoothstep(-.02,.022,d));
	} else {
		// Successive contours turn back beneath the crest like an engraved swell.
		vec3 col=vec3(.014,.076,.146)+vec3(.014,.076,.116)*gauss((y-.5)*2.3);
		col+=vec3(.005,.05,.073)*gauss((x-.48)*2.);
		float back=.55-.07*sin(9.*x+t*1.5)+.018*cos(25.*x-t*2.7)+.013*sin(43.*x+t)-.065*k;
		col+=tide*(.32*ridge(y-back,.009)+.24*ridge(y-back+.024,.006)+.15*gauss((y-back)*12.));
		float d=y-h-rip;
		col+=tide*(.19+.26*swell)*gauss(d*8.);
		col+=tide*(.34+.23*k)*smoothstep(-.005,.005,d)*exp(-8.*max(d,0.));
		float loops=0.;
		for(int i=1;i<=6;i++) {
			float v=float(i);
			float m=x+v*.007+.065*k*v/6.;
			float line=d-.031*v-(.011*v)*sin(14.*m-2.4*t+v*.19)-.013*sin(31.*m+t+v*.17);
			loops+=ridge(line,.006)*(.21-.023*v)*(.65+.35*sin(v+18.*x-1.4*t));
		}
		col+=foam*(loops+ridge(d,.011)*(.5+.4*k)+.4*ridge(d+.019,.006));
		vec2 cell=vec2(x*154.-t*2.,d*39.+t*1.8);
		float seed=noise(floor(cell));
		float bubbles=step(.77,seed)*ridge(length(fract(cell)-.5),.29)*gauss((d+.021)*15.);
		col+=foam*bubbles*(.43+.65*k);
		col+=foam*gauss((x-front)*15.)*gauss((d+.026)*17.)*swell*.72;
		// Two runs of foam break outwards from the point where the factors meet.
		if (impact>0.) {
			float travel=.54*(1.-impact*impact);
			float lead=abs(x-.5)-travel;
			float height=y-.38+.045*sin(16.*x+t);
			float rim=gauss(lead*24.)+.38*gauss((lead+.065)*42.);
			vec3 light=mix(vec3(.34,.87,1.),vec3(1.,.68,.29),gold);
			col+=strength*impact*light*(.33*gauss(height*4.)*gauss(lead*6.)
				+rim*(.58*gauss(height*10.)+.8*gauss(d*19.)));
		}
		col=mix(col,vec3(.01,.054,.11),smoothstep(.68,.97,y)*.95);
		col*=.83+.17*gauss((x-.5)*3.);
		COLOR=vec4(mix(vec3(.021,.069,.106),col,quiet),1.);
	}
}
