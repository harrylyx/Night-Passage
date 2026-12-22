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
	vec2 a = fract(p * vec2(0.1031, 0.1030));
	a += dot(a, a.yx + 33.33);
	return fract((a.x + a.y) * a.x);
}

float ridge(float d, float w) {
	return 1.0 - smoothstep(w * 0.2, w, abs(d));
}

float gauss(float x) {
	return exp(-x * x);
}

// Asymmetric steep-front rolling wave inspired by woodblock sea prints.
float skew_wave(float p, float steep) {
	return sin(p + steep * sin(p));
}

// Lightweight Balatro-inspired flowing undercurrent luminance (no texture lookups).
float swirl_band(vec2 uv, float t) {
	vec2 p = (uv - vec2(0.5, 0.56)) * vec2(3.4, 2.2);
	float acc = 0.0;
	for (int i = 0; i < 3; i++) {
		float fi = float(i + 1);
		p += vec2(sin(p.y * 1.45 + t * 0.72 * fi), cos(p.x * 1.35 - t * 0.58 * fi)) * 0.42;
		acc += sin(p.x * 1.8 - p.y * 1.2 + t * 0.9);
	}
	return 0.5 + 0.5 * sin(acc * 1.05);
}

void fragment() {
	float x = UV.x;
	float y = UV.y;
	float t = clock;
	float surge = clamp(max(heat, mult_scale * 0.88), 0.0, 1.0);
	float steep = 0.18 + surge * 0.44;
	float u = x - front;
	float crest = gauss(u * 6.7);
	float wake = gauss((u + 0.18) * 6.0);
	float k = (swell + surge * 0.58) * (crest - 0.38 * wake);

	float w1 = skew_wave(x * (7.8 + surge * 2.2) - t * (1.8 + surge * 1.25), steep);
	float w2 = skew_wave(x * (14.2 + surge * 3.0) + t * (1.35 + surge * 0.95), steep * 0.7);
	float h = (0.615 - 0.21 * surge) + (0.068 + 0.066 * surge) * w1 + (0.032 + 0.028 * surge) * w2
		+ (0.009 + 0.010 * surge) * sin(x * 36.0 - t * 2.2) - 0.24 * k;
	float rip = (0.005 + 0.004 * surge) * sin(78.0 * x - (4.6 + surge * 1.8) * t) + 0.003 * sin(156.0 * x + 5.7 * t);

	vec3 abyss = vec3(0.012, 0.068, 0.138);
	vec3 tide = mix(vec3(0.045, 0.65, 0.72), vec3(0.18, 0.88, 0.96), clamp(surge * 0.72 + gold * 0.28, 0.0, 1.0));
	vec3 frost = mix(vec3(0.84, 0.98, 1.0), vec3(1.0, 0.95, 0.80), gold * 0.42);

	if (distant) {
		float storm = clamp(swell + heat * 0.62 + mult_scale * 0.36, 0.0, 1.35);
		float lift = storm * (0.09 + 0.24 * gauss((x - front) * 4.8));
		float level = 0.56 - lift + (0.065 + storm * 0.095) * skew_wave(x * (10.5 + storm * 2.0) + t * (1.7 + storm * 0.6), 0.22 + storm * 0.28)
			+ (0.017 + storm * 0.022) * sin(x * 44.0 - t * (2.2 + storm * 1.1)) + rip * 2.6;
		float d = y - level;
		float glint = noise(floor(vec2(x * 63.0 + sin(27.0 * y + t), y * 21.0 - t * 1.2)));
		float spec = gauss((x - 0.635 + 0.04 * sin(65.0 * y - t)) * 12.0) * smoothstep(0.47, 0.94, glint);
		// Woodblock-inspired stepped depth tones.
		vec3 sea = mix(vec3(0.036, 0.225, 0.320), vec3(0.012, 0.072, 0.145), smoothstep(0.0, 0.88, d));
		float band = smoothstep(0.10, 0.13, d) * (1.0 - smoothstep(0.28, 0.32, d));
		sea += tide * band * (0.08 + 0.16 * storm);
		vec3 c_tint = mix(vec3(0.22, 0.48, 0.54), frost, clamp(storm * 0.82, 0.0, 1.0));
		sea += c_tint * ridge(d, 0.016 + storm * 0.013) * (0.55 + 0.45 * sin(28.0 * x + 2.0 * t));
		sea += storm * vec3(0.22, 0.62, 0.74) * ridge(d - 0.038 - 0.028 * sin(x * 32.0 + t * 3.8), 0.020);
		sea += vec3(0.045, 0.143, 0.165) * ridge(d + 0.075 * sin(x * 18.0 - t) + 0.024 * sin(x * 43.0), 0.018);
		sea += mix(vec3(0.90, 0.96, 1.0), vec3(1.0, 0.90, 0.62), gold) * spec * (1.0 - smoothstep(0.08, 0.85, y));
		if (flash > 0.001) {
			sea += vec3(0.76, 0.94, 1.0) * flash * (0.24 + 0.50 * ridge(d, 0.05));
		}
		COLOR = vec4(sea, smoothstep(-0.018, 0.016, d));
	} else {
		vec3 col = abyss + vec3(0.012, 0.068, 0.112) * gauss((y - 0.5) * 2.3);
		col += vec3(0.004, 0.046, 0.078) * gauss((x - 0.48) * 2.0);

		// Distant engraved back wave band.
		float back = (0.55 - 0.12 * surge) - (0.065 + 0.065 * surge) * skew_wave(9.0 * x + t * (1.45 + surge * 0.9), steep * 0.65)
			+ (0.018 + 0.016 * surge) * cos(24.0 * x - t * 2.5) - 0.06 * k;
		col += tide * ((0.28 + 0.20 * surge) * ridge(y - back, 0.008 + 0.007 * surge)
			+ (0.20 + 0.14 * surge) * ridge(y - back + 0.022, 0.005 + 0.005 * surge)
			+ (0.12 + 0.12 * surge) * gauss((y - back) * 14.0));

		float d = y - h - rip;
		float below = smoothstep(-0.004, 0.006, d);

		// Smooth flowing bioluminescent swirl undercurrent at high multipliers.
		if (surge > 0.20) {
			float sw = swirl_band(UV, t * (0.85 + surge * 0.75));
			float center_guard = 1.0 - 0.45 * gauss((x - 0.5) * 2.9) * gauss((y - 0.44) * 3.5);
			float sw_mask = smoothstep(0.32, 0.88, sw) * below * smoothstep(0.20, 0.92, surge) * center_guard;
			vec3 sw_col = mix(vec3(0.06, 0.58, 0.72), vec3(0.42, 0.94, 0.98), smoothstep(0.45, 0.95, sw));
			sw_col = mix(sw_col, vec3(0.98, 0.84, 0.46), gold * 0.35 * smoothstep(0.65, 0.98, sw));
			col += sw_col * sw_mask * (0.20 + 0.32 * surge);
		}

		// Main engraved water body.
		col += tide * (0.18 + 0.24 * swell + 0.22 * surge) * gauss(d * (9.0 - 2.4 * surge));
		col += tide * (0.32 + 0.22 * k + 0.18 * surge) * below * exp(-(7.8 - 2.0 * surge) * max(d, 0.0));

		// Crisp copperplate-engraved wave contours curving underneath the crest.
		float loops = 0.0;
		for (int i = 1; i <= 6; i++) {
			float v = float(i);
			float m = x + v * 0.007 + 0.065 * k * v / 6.0;
			float line = d - (0.030 + 0.008 * surge) * v - (0.011 * v * (1.0 + surge * 0.6)) * sin(14.0 * m - (2.3 + surge * 0.9) * t + v * 0.19)
				- (0.012 + 0.006 * surge) * sin(31.0 * m + t + v * 0.17);
			loops += ridge(line, 0.0055 + 0.0028 * surge) * (0.22 - 0.024 * v) * (0.65 + 0.35 * sin(v + 18.0 * x - 1.4 * t));
		}

		// Sharp woodblock frost crest edge with fine cellular spray speckles.
		float fine = noise(floor(vec2(x * 165.0 - t * 3.0, d * 48.0 + t * 2.0)));
		float crest_line = ridge(d, 0.009 + 0.009 * surge);
		float crest_edge = smoothstep(-0.006, 0.004, d) * (1.0 - smoothstep(0.012 + 0.018 * surge, 0.026 + 0.036 * surge, d));
		float spray = step(0.80 - 0.16 * surge, fine) * gauss((d + 0.016) * (19.0 - 6.0 * surge));

		col += frost * (loops + crest_line * (0.58 + 0.42 * k + 0.45 * surge)
			+ 0.38 * ridge(d + 0.018, 0.0055 + 0.004 * surge)
			+ crest_edge * (0.18 + 0.36 * surge)
			+ spray * (0.35 + 0.55 * k + 0.42 * surge));
		col += frost * gauss((x - front) * (16.0 - 4.0 * surge)) * gauss((d + 0.022) * (18.0 - 5.0 * surge)) * (swell + surge * 0.48) * 0.65;

		// Subtle inward tide draw during pre-impact windup.
		if (windup > 0.001) {
			vec2 p = vec2((x - 0.5) * 1.9, y - 0.45);
			float dist = length(p);
			float pull_r = mix(0.68, 0.08, windup * windup);
			float pull_ring = ridge(dist - pull_r, 0.032);
			col += mix(tide, frost, 0.5) * (pull_ring * 0.7 + gauss(dist * 4.5) * 0.25) * (0.38 + 0.55 * windup);
		}

		// Clean high-contrast twin whitewater walls breaking outward on impact.
		if (impact > 0.0) {
			float travel = 0.54 * (1.0 - impact * impact);
			float lead = abs(x - 0.5) - travel;
			float height = y - 0.38 + 0.042 * sin(16.0 * x + t);
			float rim = ridge(lead, 0.028) + 0.42 * ridge(lead + 0.062, 0.018);
			vec3 light = mix(vec3(0.42, 0.94, 1.0), frost, 0.48);
			light = mix(light, vec3(1.0, 0.90, 0.56), gold * 0.38);
			col += strength * impact * light * (0.30 * gauss(height * 4.5) * gauss(lead * 6.5)
				+ rim * (0.58 * gauss(height * 10.0) + 0.85 * gauss(d * 18.0)));
		}

		col = mix(col, vec3(0.01, 0.052, 0.108), smoothstep(0.70, 0.97, y) * mix(0.95, 0.68, surge));
		if (flash > 0.001) {
			col += vec3(0.84, 0.97, 1.0) * flash * 0.38;
		}
		col *= 0.84 + 0.16 * gauss((x - 0.5) * 3.0);
		float show_q = max(quiet, surge * 0.88);
		COLOR = vec4(mix(vec3(0.021, 0.069, 0.106), col, show_q), 1.0);
	}
}
