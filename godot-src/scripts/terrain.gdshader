shader_type spatial;
render_mode cull_disabled, diffuse_lambert, specular_schlick_ggx;

// Raft 原版岛屿地表：TerrainData 的 SplatAlpha（草/土/岩/沙 4 层权重）+ 原版 4 张 MicroSplat 层贴图
// 三向投影（水平面按 XZ、陡坡/崖壁按 ZY / XY）避免崖壁贴图被竖着拉花
uniform sampler2D splat : filter_linear, repeat_disable;
uniform sampler2D tex_grass : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tex_dirt : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tex_rock : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D tex_sand : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec2 inv_tile = vec2(0.5, 0.4167);   // 1 / 原版 TerrainLayer.TileSize (2.0, 2.4)
uniform float meters_per_unit = 19.595;       // 网格 1.0 = 原版岛半径 R 米
uniform float rough = 0.93;
uniform float wet_dark = 0.35;

varying vec2 uv_y;
varying vec2 uv_x;
varying vec2 uv_z;
varying vec3 onrm;
varying float depth_m;

void vertex() {
	vec3 o = VERTEX;
	onrm = NORMAL;
	float m = meters_per_unit;
	uv_y = vec2(o.x * m * inv_tile.x, o.z * m * inv_tile.y);
	uv_x = vec2(o.z * m * inv_tile.x, o.y * m * inv_tile.y);
	uv_z = vec2(o.x * m * inv_tile.x, o.y * m * inv_tile.y);
	depth_m = -o.y * m;   // 原版米：正数 = 水面以下
}

void fragment() {
	vec4 w = texture(splat, UV);
	float ws = w.r + w.g + w.b + w.a;
	w = ws > 0.001 ? w / ws : vec4(0.0, 0.0, 0.0, 1.0);
	vec3 n = normalize(onrm);
	vec3 bw = pow(abs(n), vec3(5.0));
	bw = normalize(bw + vec3(0.0001));
	vec3 cg = texture(tex_grass, uv_y).rgb * bw.y + texture(tex_grass, uv_x).rgb * bw.x + texture(tex_grass, uv_z).rgb * bw.z;
	vec3 cd = texture(tex_dirt, uv_y).rgb * bw.y + texture(tex_dirt, uv_x).rgb * bw.x + texture(tex_dirt, uv_z).rgb * bw.z;
	vec3 cr = texture(tex_rock, uv_y).rgb * bw.y + texture(tex_rock, uv_x).rgb * bw.x + texture(tex_rock, uv_z).rgb * bw.z;
	vec3 cs = texture(tex_sand, uv_y).rgb * bw.y + texture(tex_sand, uv_x).rgb * bw.x + texture(tex_sand, uv_z).rgb * bw.z;
	vec3 col = cg * w.r + cd * w.g + cr * w.b + cs * w.a;
	float wet = clamp(depth_m / 1.6, 0.0, 1.0);
	ALBEDO = col * (1.0 - wet_dark * wet);
	ROUGHNESS = rough - 0.25 * wet;
	SPECULAR = 0.22;
	METALLIC = 0.0;
}
