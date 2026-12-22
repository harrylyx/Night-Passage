shader_type canvas_item;
render_mode unshaded;

uniform sampler2D screen_texture : hint_screen_texture, filter_linear;
uniform vec2 center = vec2(0.5, 0.494);
uniform float aspect = 0.5625;
uniform float wave1_r = 0.0;
uniform float wave1_force = 0.0;
uniform float wave1_thick = 0.06;
uniform float wave2_r = 0.0;
uniform float wave2_force = 0.0;
uniform float wave2_thick = 0.05;
uniform float aberration = 0.0;
uniform float vignette = 0.0;
uniform float bloom = 0.0;
uniform vec3 bloom_tint = vec3(0.75, 0.96, 1.0);

float ring_mask(float d, float r, float thick) {
	if (r <= 0.001 || thick <= 0.001) {
		return 0.0;
	}
	float a = smoothstep(r - thick, r, d);
	float b = smoothstep(r, r + thick * 0.65, d);
	return max(a - b, 0.0);
}

void fragment() {
	vec2 uv = SCREEN_UV;
	vec2 rel = uv - center;
	vec2 corr = vec2(rel.x * aspect, rel.y);
	float dist = length(corr);
	vec2 dir = dist > 0.0001 ? normalize(corr) : vec2(0.0);
	vec2 uv_dir = vec2(dir.x / max(aspect, 0.001), dir.y);

	float m1 = ring_mask(dist, wave1_r, wave1_thick);
	float m2 = ring_mask(dist, wave2_r, wave2_thick);
	float disp = m1 * wave1_force + m2 * wave2_force;
	vec2 offset = uv_dir * disp;
	float ab = aberration * (m1 + m2 * 0.8);

	vec3 col;
	col.r = texture(screen_texture, clamp(uv - offset - uv_dir * ab, vec2(0.0), vec2(1.0))).r;
	col.g = texture(screen_texture, clamp(uv - offset, vec2(0.0), vec2(1.0))).g;
	col.b = texture(screen_texture, clamp(uv - offset + uv_dir * ab, vec2(0.0), vec2(1.0))).b;

	// Crisp cool water rim riding the refracting wave crest.
	float rim1 = smoothstep(wave1_thick * 0.45, 0.0, abs(dist - wave1_r)) * clamp(abs(wave1_force) * 14.0, 0.0, 1.0);
	float rim2 = smoothstep(wave2_thick * 0.45, 0.0, abs(dist - wave2_r)) * clamp(abs(wave2_force) * 14.0, 0.0, 1.0);
	col += vec3(0.55, 0.94, 1.0) * (rim1 * 0.24 + rim2 * 0.20);

	// Soft vignette pulls focus inward during anticipation and climax.
	if (vignette > 0.001) {
		float edge = smoothstep(0.24, 0.78, dist);
		col *= 1.0 - edge * clamp(vignette, 0.0, 0.52);
	}

	// Soft radial core glow replaces flat fullscreen rectangle flashes.
	if (bloom > 0.001) {
		float core = exp(-dist * dist * 13.0);
		float halo = exp(-dist * dist * 3.8) * 0.35;
		col += bloom_tint * (core + halo) * bloom;
	}

	COLOR = vec4(col, 1.0);
}
