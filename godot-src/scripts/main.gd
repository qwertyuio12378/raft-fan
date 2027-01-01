# 浮筏余生 · Godot 4 开源引擎重制版 —— 主逻辑（世界/海洋/玩家/木筏/设施/鲨鱼/小岛/存档）
extends Node3D

const G = preload("res://scripts/data.gd")
const Models = preload("res://scripts/models.gd")
const GameUI = preload("res://scripts/ui.gd")

const TILE := 2.0
const DECK_Y := 0.34
const DAY_LEN := 480.0
const EYE_H := 1.62
const SAVE_PATH := "user://raft_godot_save.json"
const ISLAND_DOCK_Z := -7.3
const ISLAND_R := 4.6
const WIND_DIR := Vector2(0.28, -1.0)   # 洋流 / 风向（世界坐标，向 -Z 略偏 +X）
const DRIFT_SPEED := 0.45
const SAIL_SPEED := 3.1
const TURN_RATE := 0.62
const ISLAND_DEFS := [
	[Vector2(4.0, -42.0), 0.72, "椰林小岛"],
	[Vector2(-30.0, -74.0), 1.0, "棕榈湾"],
	[Vector2(34.0, -98.0), 0.82, "礁石岛"],
	[Vector2(-4.0, -136.0), 1.3, "大本营岛"],
	[Vector2(52.0, -172.0), 0.9, "东岸岛"],
	[Vector2(-58.0, -190.0), 1.05, "西岸岛"],
	[Vector2(8.0, -226.0), 0.85, "远航岛"],
	[Vector2(-96.0, -54.0), 0.95, "西侧岛"],
]

# 海面波谱（与 Ultimate Water 同思路的谱海面：长涌浪 + 中浪 + 细碎短波，单位：米/度）
# [波长 m, 振幅 m, 水平位移系数(陡度), 相对风向偏角 deg]
const OCEAN_GEO_WAVES := [
	[34.0, 0.135, 0.50, 0.0],
	[21.0, 0.095, 0.55, 17.0],
	[14.0, 0.072, 0.55, -23.0],
	[9.5, 0.052, 0.55, 32.0],
]
# [波长 m, 振幅 m, 相对风向偏角 deg] —— 只参与片元法线（亚网格级细节）
const OCEAN_FINE_WAVES := [
	[6.8, 0.038, -37.0],
	[4.6, 0.028, 50.0],
	[3.2, 0.020, -54.0],
	[2.3, 0.014, 64.0],
	[1.6, 0.010, -67.0],
	[1.15, 0.007, 78.0],
]

var ui
var env: Environment
var sky_mat: ProceduralSkyMaterial
var sun: DirectionalLight3D
var ocean_mat: ShaderMaterial
var ocean_node: MeshInstance3D
var _geo_waves := PackedFloat32Array()   # 6 floats/波：dx, dz, k, 振幅, 陡度q, 角频率
var _fine_waves := PackedFloat32Array()  # 5 floats/波：dx, dz, k, 振幅, 角频率
var camera: Camera3D
var hand_root: Node3D
var hand_model: Node3D
var hand_bob := 0.0

var state := "menu"   # menu / playing / paused / dead
var ppos := Vector3(0.0, DECK_Y + EYE_H, 0.6)
var yaw := 0.0
var pitch := -0.3
var inv := {}
var tools := {"rod": false, "spear": false}
var tool := "hook"
var stats := {"water": 100.0, "food": 100.0, "health": 100.0}
var tod := 8.5 / 24.0 * DAY_LEN
var day := 1
var elapsed := 0.0
var time := 0.0
var _debris_yaw := 0.0
var joy_vec := Vector2.ZERO
var is_touch := false
var interacted_hint := ""

var tiles := {}        # "gx,gz" -> {gx, gz, x, z, node, mt, structure, bites}
var debris := []       # {node, type, x, z, phase}

var shark_node: Node3D
var shark_state := "none"
var shark_t := 0.0
var shark_attack_t := 26.0
var shark_pos := Vector3(14, -0.4, 0)
var shark_ang := 0.0
var shark_from := Vector3.ZERO
var shark_to := Vector3.ZERO
var shark_target = null

var island_pick_cd := 0.0
var islands: Array = []          # {node, world: Vector2, scale, name}
var raft_pos := Vector2.ZERO     # 木筏世界坐标 (x, z)
var raft_yaw := 0.0              # 木筏朝向（世界）
var raft_vel := Vector2.ZERO     # 世界速度
# --- 真实物理（RigidBody3D + 浮力/洋流/风帆/舵/锚/岛坡碰撞） ---
const RAFT_BOX_H := 0.5
const WAVE_BK := 20400.0
const WAVE_BD := 2600.0
const DAMP_LIN := 0.9
const STEER_TORQUE := 2500.0
var raft_root: Node3D
var raft_body: RigidBody3D
var _raft_heave := 0.0
var _raft_pitch := 0.0
var _raft_roll := 0.0
var _steer_in := Vector2.ZERO
var _test_steer := false
var _buoy_pts: Array = []
var _box_cx := 0.0
var _box_cz := 0.0
var sail_open := false
var anchor_down := false
var steer_mode := false
var wheel_angle := 0.0
var nav_sail: Node3D
var nav_wheel: Node3D
var nav_anchor: Node3D

var build_mode = null   # {id}
var ghost: Node3D = null
var build_candidate = {}  # {valid, gx, gz, tile, pos}
var build_sheet_open := true
const TOP_H := 2.36
var build_rot := 0
var blueprints: Array = []
var bp_mat: StandardMaterial3D
var palms: Array = []
var island_picks: Array = []
var storage_tile = null
var _last_ui_sheet := -1
var _last_ui_sig := ""

var hook_fly = null
var flying_hook: Node3D
var hook_rope: MeshInstance3D
var rod_state := "idle"
var rod_t := 0.0
var rod_bite := false
var rod_line: MeshInstance3D
var spear_cd := 0.0
var spear_anim := 0.0
var use_cd := 0.0
var swing := 0.0
var shake := 0.0
var save_t := 0.0
var rng := RandomNumberGenerator.new()
var target_debris = null
var target_struct = null
var ghost_mat_g: StandardMaterial3D
var ghost_mat_r: StandardMaterial3D

class RaftBody extends RigidBody3D:
	var game_ref
	func _integrate_forces(state: PhysicsDirectBodyState3D) -> void:
		if game_ref: game_ref._raft_integrate(state)

func _ready() -> void:
	rng.randomize()
	is_touch = OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")
	_setup_environment()
	_setup_ocean()
	_setup_camera()
	_setup_islands()
	_setup_raft_physics()
	_setup_nav()
	_setup_shark()
	_setup_hand()
	init_raft()
	populate_debris()
	ui = GameUI.new()
	ui.game = self
	add_child(ui)
	_update_sun(0.0)
	ui.show_menu(FileAccess.file_exists(SAVE_PATH))
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	if "--selftest" in OS.get_cmdline_user_args():
		call_deferred("_run_selftest")
	if "--smoke" in OS.get_cmdline_user_args():
		call_deferred("_run_smoke")
	if "--buildtest" in OS.get_cmdline_user_args():
		call_deferred("_run_buildtest")

# ============================================================ 环境 / 海洋 / 相机
func _setup_environment() -> void:
	sky_mat = ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.16, 0.38, 0.74)
	sky_mat.sky_horizon_color = Color(0.56, 0.77, 0.91)
	sky_mat.ground_bottom_color = Color(0.16, 0.34, 0.5)
	sky_mat.ground_horizon_color = Color(0.56, 0.77, 0.91)
	sky_mat.sun_angle_max = 18.0
	sky_mat.sun_curve = 0.12
	sky_mat.sky_curve = 0.22
	var sky := Sky.new()
	sky.sky_material = sky_mat
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_color = Color(0.78, 0.84, 0.95)
	env.ambient_light_sky_contribution = 0.45
	env.ambient_light_energy = 0.72
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.0
	env.glow_enabled = false
	env.fog_enabled = true
	env.fog_light_color = Color(0.60, 0.78, 0.90)
	env.fog_density = 0.0009
	env.fog_sky_affect = 0.0
	env.fog_sun_scatter = 0.12
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.1
	env.adjustment_saturation = 1.04
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 55.0
	sun.shadow_bias = 0.06
	sun.shadow_normal_bias = 1.5
	sun.shadow_blur = 1.4
	sun.light_energy = 1.3
	add_child(sun)

func _ocean_init_waves() -> void:
	_geo_waves.clear()
	_fine_waves.clear()
	var wind := WIND_DIR.normalized()
	for d in OCEAN_GEO_WAVES:
		var ang: float = deg_to_rad(float(d[3]))
		var dx: float = wind.x * cos(ang) - wind.y * sin(ang)
		var dz: float = wind.x * sin(ang) + wind.y * cos(ang)
		var k: float = TAU / float(d[0])
		_geo_waves.append_array(PackedFloat32Array([dx, dz, k, float(d[1]), float(d[2]), sqrt(9.81 * k)]))
	for d in OCEAN_FINE_WAVES:
		var ang2: float = deg_to_rad(float(d[2]))
		var dx2: float = wind.x * cos(ang2) - wind.y * sin(ang2)
		var dz2: float = wind.x * sin(ang2) + wind.y * cos(ang2)
		var k2: float = TAU / float(d[0])
		_fine_waves.append_array(PackedFloat32Array([dx2, dz2, k2, float(d[1]), sqrt(9.81 * k2)]))

func _ocean_geo_glsl() -> String:
	# 把 GDScript 里的同一组 Gerstner 波谱展开成顶点着色器代码（保证物理 wave_h 与画面完全同步）
	var s := ""
	for i in range(0, _geo_waves.size(), 6):
		var dx: float = _geo_waves[i]
		var dz: float = _geo_waves[i + 1]
		var k: float = _geo_waves[i + 2]
		var a: float = _geo_waves[i + 3]
		var q: float = _geo_waves[i + 4]
		var om: float = _geo_waves[i + 5]
		s += "\tph = (%.5f * p.x + %.5f * p.y) * %.5f - %.5f * t;\n" % [dx, dz, k, om]
		s += "\tsn = sin(ph); cs = cos(ph);\n"
		s += "\tdisp += vec2(%.5f, %.5f) * (%.6f * cs);\n" % [dx, dz, q * a]
		s += "\th += %.5f * sn;\n" % a
		s += "\tsx += %.6f * cs; sz += %.6f * cs;\n" % [a * k * dx, a * k * dz]
		s += "\tsxx += %.6f * sn; szz += %.6f * sn; sxz += %.6f * sn;\n" % [q * a * k * dx * dx, q * a * k * dz * dz, q * a * k * dx * dz]
	return s

func _ocean_fine_glsl() -> String:
	# 亚网格级短波（只参与片元法线，给几何网格补上细碎波纹）
	var s := ""
	for i in range(0, _fine_waves.size(), 5):
		var dx: float = _fine_waves[i]
		var dz: float = _fine_waves[i + 1]
		var k: float = _fine_waves[i + 2]
		var a: float = _fine_waves[i + 3]
		var om: float = _fine_waves[i + 4]
		s += "\tds += vec2(%.5f, %.5f) * (%.6f * cos((%.5f * wp.x + %.5f * wp.y) * %.5f - %.5f * u_time));\n" % [dx, dz, a * k, dx, dz, k, om]
	return s

func _setup_ocean() -> void:
	_ocean_init_waves()
	var mesh := PlaneMesh.new()
	mesh.size = Vector2(520, 520)
	mesh.subdivide_width = 150
	mesh.subdivide_depth = 150
	var sh := Shader.new()
	var code := """shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, shadows_disabled;
uniform vec3 u_deep : source_color = vec3(0.040, 0.220, 0.400);
uniform vec3 u_mid : source_color = vec3(0.065, 0.310, 0.500);
uniform vec3 u_lagoon : source_color = vec3(0.150, 0.520, 0.520);
uniform vec3 u_sky_top : source_color = vec3(0.16, 0.38, 0.74);
uniform vec3 u_sky_hor : source_color = vec3(0.56, 0.77, 0.91);
uniform vec3 u_sun_col : source_color = vec3(1.0, 0.95, 0.85);
uniform vec3 u_foam : source_color = vec3(0.95, 0.98, 1.0);
uniform vec3 u_sun_dir = vec3(0.3, 0.6, -0.4);
uniform vec2 u_off = vec2(0.0, 0.0);
uniform float u_yaw = 0.0;
uniform float u_time = 0.0;
uniform vec2 u_wind = vec2(0.27, -0.96);
uniform sampler2D u_nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D u_foamtex : filter_linear_mipmap, repeat_enable;
uniform vec4 u_isl0 = vec4(0.0);
uniform vec4 u_isl1 = vec4(0.0);
uniform vec4 u_isl2 = vec4(0.0);
uniform vec4 u_isl3 = vec4(0.0);
uniform vec4 u_isl4 = vec4(0.0);
uniform vec4 u_isl5 = vec4(0.0);
uniform vec4 u_isl6 = vec4(0.0);
uniform vec4 u_isl7 = vec4(0.0);

varying vec3 wpos;
varying vec3 wnrm;
varying float v_foam;

vec2 to_world_xz(vec2 l) {
	float c = cos(u_yaw); float s = sin(u_yaw);
	return vec2(l.x * c + l.y * s, -l.x * s + l.y * c) + u_off;
}
vec2 to_local_xz(vec2 d) {
	float c = cos(u_yaw); float s = sin(u_yaw);
	return vec2(d.x * c - d.y * s, d.x * s + d.y * c);
}

void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec2 p = to_world_xz(w.xz);
	float t = u_time;
	float ph = 0.0; float sn = 0.0; float cs = 0.0;
	vec2 disp = vec2(0.0);
	float h = 0.0;
	float sx = 0.0; float sz = 0.0;
	float sxx = 0.0; float szz = 0.0; float sxz = 0.0;
//__GEO_WAVES__
	vec2 ld = to_local_xz(disp);
	VERTEX.x += ld.x;
	VERTEX.z += ld.y;
	VERTEX.y += h;
	vec2 wp = p + disp;
	float jxx = 1.0 - sxx;
	float jzz = 1.0 - szz;
	float jac = jxx * jzz - sxz * sxz;
	v_foam = clamp((0.93 - jac) * 6.0, 0.0, 1.0);
	wnrm = normalize(vec3(-sz * sxz - jzz * sx, jxx * jzz - sxz * sxz, -sxz * sx - sz * jxx));
	wpos = vec3(wp.x, w.y + h, wp.y);
}

vec3 sky_refl(vec3 r) {
	float y = clamp(r.y, 0.0, 1.0);
	vec3 c = mix(u_sky_top, u_sky_hor, pow(1.0 - y, 0.22));
	float sd = max(dot(r, normalize(u_sun_dir)), 0.0);
	c += u_sun_col * (pow(sd, 24.0) * 0.15 + pow(sd, 320.0) * 1.1 + smoothstep(0.9994, 0.9998, sd) * 5.0);
	return c;
}

void isl_add(vec4 isl, vec2 p, inout float sh, inout float shore) {
	float rw = isl.z;
	float sc = isl.w;
	if (rw <= 0.0) { return; }
	vec2 dv = p - isl.xy;
	float reach = rw + sc * 9.0;
	if (dot(dv, dv) > reach * reach) { return; }
	float d = length(dv);
	sh = max(sh, 1.0 - smoothstep(rw + sc * 0.9, rw + sc * 4.5, d));
	float n1 = texture(u_foamtex, p * 0.06 + vec2(u_time * 0.02, 0.0)).b;
	float n2 = texture(u_foamtex, p * 0.14 - vec2(u_time * 0.03, u_time * 0.01)).r;
	float wob = (n1 - 0.5) * 1.0 * sc + sin(u_time * 1.1 + d * 0.9) * 0.2 * sc;
	float band = 1.0 - smoothstep(0.0, 0.7 * sc + 0.15, abs(d - rw - 0.15 * sc + wob));
	float band2 = 1.0 - smoothstep(0.0, 0.4 * sc + 0.1, abs(d - rw - 1.4 * sc + wob * 0.6));
	shore = max(shore, clamp(band * (0.55 + 0.65 * n2) + band2 * 0.5 * clamp(n2 * 1.4, 0.0, 1.0), 0.0, 1.0));
}

void fragment() {
	vec2 cw2 = to_world_xz(CAMERA_POSITION_WORLD.xz);
	vec3 camw = vec3(cw2.x, CAMERA_POSITION_WORLD.y, cw2.y);
	vec2 wp = wpos.xz;
	vec3 vdir = camw - wpos;
	float dist = length(vdir);
	vdir /= max(dist, 0.001);
	if (!FRONT_FACING) {
		// 从水下仰视：斯涅尔窗内透亮、窗外全内反射的深青色
		float up = clamp(vdir.y, 0.0, 1.0);
		float win = smoothstep(0.64, 0.82, up);
		vec3 under = mix(u_deep * 1.2, mix(u_lagoon, u_sky_hor, 0.5), win);
		ALBEDO = under;
		ALPHA = 0.97;
	} else {
		vec3 sun3 = normalize(u_sun_dir);
		float sunf = clamp(sun3.y * 3.2, 0.0, 1.0);
		float det = 1.0 - smoothstep(26.0, 150.0, dist);
		vec2 ds = vec2(0.0);
//__FINE_WAVES__
		ds *= det;
		vec2 wd = normalize(u_wind);
		vec3 t1 = texture(u_nrm, wp * 0.035 + wd * (u_time * 0.012)).xyz * 2.0 - 1.0;
		vec3 t2 = texture(u_nrm, vec2(wp.x * 0.76 - wp.y * 0.64, wp.x * 0.64 + wp.y * 0.76) * 0.085 + vec2(u_time * 0.016, -u_time * 0.012)).xyz * 2.0 - 1.0;
		vec3 t3 = texture(u_nrm, wp * 0.23 + vec2(-u_time * 0.02, u_time * 0.027)).xyz * 2.0 - 1.0;
		vec2 dn = ds * 0.9 + t1.xy * 0.26 + t2.xy * 0.17 * det + t3.xy * 0.09 * det;
		vec3 wn = normalize(vec3(wnrm.x + dn.x, wnrm.y, wnrm.z + dn.y));
		float ndv = clamp(dot(wn, vdir), 0.0, 1.0);
		float fres = clamp(0.02 + 0.98 * pow(1.0 - ndv, 5.0), 0.0, 0.92);
		vec3 rdir = reflect(-vdir, wn);
		rdir.y = max(rdir.y, 0.015);
		vec3 refl = sky_refl(rdir);
		float crest = clamp(wpos.y * 1.85 + 0.42, 0.0, 1.0);
		vec3 body = mix(u_deep, u_mid, crest * crest);
		float sss = pow(clamp(dot(vdir, -sun3) * 0.5 + 0.5, 0.0, 1.0), 3.0);
		body += u_mid * (sss * crest * 0.55 * sunf);
		float shallow = 0.0;
		float shore = 0.0;
		isl_add(u_isl0, wp, shallow, shore);
		isl_add(u_isl1, wp, shallow, shore);
		isl_add(u_isl2, wp, shallow, shore);
		isl_add(u_isl3, wp, shallow, shore);
		isl_add(u_isl4, wp, shallow, shore);
		isl_add(u_isl5, wp, shallow, shore);
		isl_add(u_isl6, wp, shallow, shore);
		isl_add(u_isl7, wp, shallow, shore);
		body = mix(body, u_lagoon, shallow * 0.88);
		float f1 = texture(u_foamtex, wp * 0.05 + wd * (u_time * 0.010)).r;
		float f2 = texture(u_foamtex, wp * 0.13 - wd.yx * (u_time * 0.016)).b;
		float patch = smoothstep(0.52, 0.80, f1 * 0.85 + f2 * 0.22);
		float cap = smoothstep(0.20, 0.33, wpos.y) * patch * (0.45 + 0.55 * v_foam);
		cap += smoothstep(0.74, 0.93, f2) * 0.22 * smoothstep(0.10, 0.30, wpos.y);
		float foam = clamp(max(cap, shore), 0.0, 1.0) * (1.0 - smoothstep(150.0, 320.0, dist));
		vec3 col = mix(body, refl, fres);
		vec3 hv = normalize(sun3 + vdir);
		float nh = max(dot(wn, hv), 0.0);
		float spark = texture(u_foamtex, wp * 0.40 + vec2(u_time * 0.09, u_time * 0.06)).g;
		float spec = pow(nh, 1200.0) * 5.0 + pow(nh, 260.0) * 0.35 + pow(nh, 36.0) * 0.06;
		col += u_sun_col * spec * sunf * (0.68 + spark * 0.6);
		col = mix(col, u_foam, foam * 0.92);
		float haze = smoothstep(50.0, 235.0, dist);
		col = mix(col, u_sky_hor, haze);
		float alpha = 1.0 - shallow * (0.62 - 0.5 * fres);
		alpha = max(alpha, foam);
		alpha = max(alpha, haze);
		ALBEDO = col;
		ALPHA = clamp(alpha, 0.0, 1.0);
	}
}
"""
	code = code.replace("//__GEO_WAVES__", _ocean_geo_glsl())
	code = code.replace("//__FINE_WAVES__", _ocean_fine_glsl())
	sh.code = code
	ocean_mat = ShaderMaterial.new()
	ocean_mat.shader = sh
	if ResourceLoader.exists("res://assets/tex/water_normal.png"):
		ocean_mat.set_shader_parameter("u_nrm", load("res://assets/tex/water_normal.png"))
	if ResourceLoader.exists("res://assets/tex/water_foam.png"):
		ocean_mat.set_shader_parameter("u_foamtex", load("res://assets/tex/water_foam.png"))
	ocean_mat.set_shader_parameter("u_wind", WIND_DIR.normalized())
	for i in 8:
		var isl := Vector4(0.0, 0.0, 0.0, 0.0)
		if i < ISLAND_DEFS.size():
			var wdef: Array = ISLAND_DEFS[i]
			var wpos: Vector2 = wdef[0]
			var sc: float = float(wdef[1])
			isl = Vector4(wpos.x, wpos.y, 5.5 * sc, sc)
		ocean_mat.set_shader_parameter("u_isl%d" % i, isl)
	mesh.material = ocean_mat
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.name = "Ocean"
	mi.extra_cull_margin = 4.0
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	ocean_node = mi

func _setup_camera() -> void:
	camera = Camera3D.new()
	camera.fov = 72.0
	camera.near = 0.05
	camera.far = 600.0
	camera.current = true
	add_child(camera)
	hand_root = Node3D.new()
	hand_root.position = Vector3(0.64, -0.56, -0.78)
	hand_root.rotation_degrees = Vector3(-52.0, 20.0, 42.0)
	hand_root.scale = Vector3(0.72, 0.72, 0.72)
	camera.add_child(hand_root)
	# 钩爪飞行体 + 绳索
	flying_hook = Models.make_hand_tool("hook")
	flying_hook.visible = false
	flying_hook.scale = Vector3(0.7, 0.7, 0.7)
	add_child(flying_hook)
	hook_rope = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.012
	cm.bottom_radius = 0.012
	cm.height = 1.0
	cm.radial_segments = 5
	cm.material = Models.mat(Color(0.82, 0.72, 0.5), 0.9)
	hook_rope.mesh = cm
	hook_rope.visible = false
	add_child(hook_rope)
	rod_line = MeshInstance3D.new()
	var cm2 := CylinderMesh.new()
	cm2.top_radius = 0.008
	cm2.bottom_radius = 0.008
	cm2.height = 1.0
	cm2.radial_segments = 4
	cm2.material = Models.mat(Color(0.9, 0.9, 0.88), 0.6)
	rod_line.mesh = cm2
	rod_line.visible = false
	add_child(rod_line)

func _setup_islands() -> void:
	for i in ISLAND_DEFS.size():
		var def: Array = ISLAND_DEFS[i]
		var v: int = [2, 3, 1, 0][i % 4]   # 按观感排序：先绿洲/沙滩型，岩岛放后面
		var node := Models.make_island(11 + i * 7, 0 if i < 4 else 1, v)
		var sc: float = def[1]
		var k: float = 7.0 * sc
		node.scale = Vector3(k, k, k)
		add_child(node)
		islands.append({"node": node, "world": def[0], "scale": sc, "variant": v, "name": def[2]})
		for c in node.get_children():
			if c.has_meta("palm"):
				palms.append({"island": i, "node": c, "hits": 3, "dead": false})
			elif c.has_meta("pick"):
				island_picks.append({"island": i, "node": c, "loot": String(c.get_meta("pick")), "timer": 0.0, "dead": false})
		# 小岛的真实碰撞体：带缓坡的凸包（按原版岛地形缩放），木筏会被岛坡挡住/能顺着缓坡冲上沙滩
		var body := StaticBody3D.new()
		body.name = "IslandBody%d" % i
		body.collision_layer = 2
		body.collision_mask = 0
		body.position = Vector3(def[0].x, 0.0, def[0].y)
		add_child(body)
		var cshape := ConvexPolygonShape3D.new()
		var pts := PackedVector3Array()
		for rg in [[0.93, -0.6], [0.84, -0.05], [0.68, 0.28], [0.38, 0.55]]:
			var rad: float = float(rg[0]) * k
			var ry: float = float(rg[1])
			for j in 12:
				var ang := float(j) / 12.0 * TAU
				pts.append(Vector3(cos(ang) * rad, ry, sin(ang) * rad))
		pts.append(Vector3(0.0, -0.6, 0.0))
		pts.append(Vector3(0.0, 0.62, 0.0))
		cshape.points = pts
		var ics := CollisionShape3D.new()
		ics.shape = cshape
		body.add_child(ics)

func _setup_nav() -> void:
	nav_sail = Models.make_sail()
	nav_sail.position = Vector3(-1.15, DECK_Y, -1.25)
	raft_root.add_child(nav_sail)
	nav_wheel = Models.make_wheel()
	nav_wheel.position = Vector3(1.15, DECK_Y, -0.55)
	raft_root.add_child(nav_wheel)
	nav_anchor = Models.make_anchor()
	nav_anchor.position = Vector3(-1.35, DECK_Y, -1.65)
	raft_root.add_child(nav_anchor)
	_refresh_nav_visual()

func _refresh_nav_visual() -> void:
	if nav_sail:
		var cloth := nav_sail.get_node_or_null("Cloth")
		if cloth: cloth.visible = sail_open
		var roll := nav_sail.get_node_or_null("Roll")
		if roll: roll.visible = not sail_open
	if nav_wheel:
		var w := nav_wheel.get_node_or_null("Wheel")
		if w: w.rotation.z = wheel_angle
	if nav_anchor:
		var a := nav_anchor.get_node_or_null("Anchor")
		if a: a.position.y = 0.42 if anchor_down else 0.82

func _reset_world() -> void:
	sail_open = false
	anchor_down = false
	steer_mode = false
	wheel_angle = 0.0
	_teleport_raft(Vector2.ZERO, 0.0)
	_refresh_nav_visual()

func _local_to_world_at(l: Vector2, p: Vector2, yw: float) -> Vector2:
	var c := cos(yw); var s := sin(yw)
	return Vector2(l.x * c + l.y * s, -l.x * s + l.y * c) + p

func _world_to_local_at(w: Vector2, p: Vector2, yw: float) -> Vector2:
	var c := cos(yw); var s := sin(yw)
	var dx: float = w.x - p.x
	var dz: float = w.y - p.y
	return Vector2(dx * c - dz * s, dx * s + dz * c)

func _local_to_world(l: Vector2) -> Vector2:
	return _local_to_world_at(l, raft_pos, raft_yaw)

func _world_to_local(w: Vector2) -> Vector2:
	return _world_to_local_at(w, raft_pos, raft_yaw)

func _update_world_nodes() -> void:
	for i in islands.size():
		var l := _world_to_local(islands[i].world)
		islands[i].node.position = Vector3(l.x, 0.0, l.y)
		islands[i].node.visible = (islands[i].world - raft_pos).length() < 215.0
	if ocean_mat:
		ocean_mat.set_shader_parameter("u_off", raft_pos)
		ocean_mat.set_shader_parameter("u_yaw", raft_yaw)
		ocean_mat.set_shader_parameter("u_time", time)

# ============================================================ 真实物理：木筏刚体
func _wave_disp(px: float, pz: float, t: float) -> Vector2:
	var dx := 0.0
	var dz := 0.0
	var i := 0
	var n: int = _geo_waves.size()
	while i < n:
		var wx: float = _geo_waves[i]
		var wz: float = _geo_waves[i + 1]
		var k: float = _geo_waves[i + 2]
		var a: float = _geo_waves[i + 3]
		var q: float = _geo_waves[i + 4]
		var om: float = _geo_waves[i + 5]
		var c: float = cos((wx * px + wz * pz) * k - om * t) * q * a
		dx += wx * c
		dz += wz * c
		i += 6
	return Vector2(dx, dz)

func wave_h(x: float, z: float, t: float) -> float:
	# Gerstner 波（与海面着色器同一组波谱、同一公式）：先反解水平位移，再累加竖直位移
	if _geo_waves.is_empty():
		_ocean_init_waves()
	var px := x
	var pz := z
	for _it in 2:
		var d: Vector2 = _wave_disp(px, pz, t)
		px = x - d.x
		pz = z - d.y
	var h := 0.0
	var i := 0
	var n: int = _geo_waves.size()
	while i < n:
		var wx: float = _geo_waves[i]
		var wz: float = _geo_waves[i + 1]
		var k: float = _geo_waves[i + 2]
		var a: float = _geo_waves[i + 3]
		var om: float = _geo_waves[i + 5]
		h += sin((wx * px + wz * pz) * k - om * t) * a
		i += 6
	return h

func _setup_raft_physics() -> void:
	raft_root = Node3D.new()
	raft_root.name = "RaftRoot"
	add_child(raft_root)
	var rb := RaftBody.new()
	rb.game_ref = self
	rb.name = "RaftBody"
	rb.mass = 500.0
	rb.gravity_scale = 1.0
	rb.linear_damp = DAMP_LIN
	rb.angular_damp = 3.0
	rb.can_sleep = false
	rb.collision_layer = 1
	rb.collision_mask = 2
	rb.position = Vector3(raft_pos.x, 0.0, raft_pos.y)
	add_child(rb)
	raft_body = rb
	var cs := CollisionShape3D.new()
	cs.name = "Col"
	cs.shape = BoxShape3D.new()
	cs.position = Vector3(0.0, DECK_Y - RAFT_BOX_H * 0.5, 0.0)
	rb.add_child(cs)
	_rebuild_raft_shape()

func _rebuild_raft_shape() -> void:
	if raft_body == null: return
	var minx := -1.98; var maxx := 1.98; var minz := -1.98; var maxz := 1.98
	if tiles.size() > 0:
		minx = 1e9; maxx = -1e9; minz = 1e9; maxz = -1e9
		for k in tiles.keys():
			var t = tiles[k]
			minx = minf(minx, t.x - 0.98); maxx = maxf(maxx, t.x + 0.98)
			minz = minf(minz, t.z - 0.98); maxz = maxf(maxz, t.z + 0.98)
	var cs: CollisionShape3D = raft_body.get_node_or_null("Col")
	if cs:
		var bx: BoxShape3D = cs.shape
		bx.size = Vector3(maxx - minx, RAFT_BOX_H, maxz - minz)
		cs.position = Vector3((minx + maxx) * 0.5, DECK_Y - RAFT_BOX_H * 0.5, (minz + maxz) * 0.5)
	_box_cx = (minx + maxx) * 0.5
	_box_cz = (minz + maxz) * 0.5
	var hx: float = (maxx - minx) * 0.5 - 0.25
	var hz: float = (maxz - minz) * 0.5 - 0.25
	_buoy_pts = [
		Vector3(_box_cx - hx, 0.0, _box_cz - hz), Vector3(_box_cx + hx, 0.0, _box_cz - hz),
		Vector3(_box_cx - hx, 0.0, _box_cz + hz), Vector3(_box_cx + hx, 0.0, _box_cz + hz)]

func _teleport_raft(p: Vector2, yw: float) -> void:
	raft_pos = p
	raft_yaw = yw
	raft_vel = Vector2.ZERO
	_raft_heave = 0.0; _raft_pitch = 0.0; _raft_roll = 0.0
	if raft_body:
		raft_body.global_position = Vector3(p.x, wave_h(p.x, p.y, time) * 0.5, p.y)
		raft_body.rotation = Vector3.ZERO
		raft_body.rotation.y = yw
		raft_body.linear_velocity = Vector3.ZERO
		raft_body.angular_velocity = Vector3.ZERO
	if raft_root:
		raft_root.position = Vector3.ZERO
		raft_root.rotation = Vector3.ZERO
	_update_world_nodes()

func _raft_integrate(state: PhysicsDirectBodyState3D) -> void:
	var dt: float = state.step
	if dt <= 0.0: return
	var m: float = raft_body.mass
	var tr: Transform3D = state.transform
	var origin: Vector3 = tr.origin
	var w3 := Vector3(WIND_DIR.x, 0.0, WIND_DIR.y).normalized()
	# 浮力：四角按各自所在位置的波高计算 → 随浪起伏 + 自然横摇/纵摇
	for c in _buoy_pts:
		var lw: Vector3 = tr * c
		var h: float = wave_h(lw.x, lw.z, time)
		var depth: float = h - lw.y
		if depth > 0.0:
			var vp: Vector3 = state.linear_velocity + state.angular_velocity.cross(lw - origin)
			var f: float = WAVE_BK * minf(depth, 0.6) - WAVE_BD * vp.y
			if f > 0.0:
				state.apply_force(Vector3.UP * f, lw - origin)
	# 洋流
	state.apply_central_force(Vector3(w3.x, 0.0, w3.z) * (m * DRIFT_SPEED * DAMP_LIN))
	# 船帆：只顺风/斜顺风有效；作用点偏在桅杆处产生自然偏航力矩
	if sail_open and not anchor_down:
		var heading: Vector3 = -tr.basis.z
		heading.y = 0.0
		if heading.length() > 0.01:
			heading = heading.normalized()
			var align: float = maxf(0.0, heading.dot(w3))
			if align > 0.02:
				var base: float = m * SAIL_SPEED * DAMP_LIN * align
				state.apply_central_force(heading * base)
	# 船舵：转向力矩，船速越快舵效越好
	if steer_mode and absf(_steer_in.x) > 0.1 and not anchor_down:
		var sp: float = clampf(Vector2(state.linear_velocity.x, state.linear_velocity.z).length() / 1.5, 0.35, 1.0)
		state.apply_torque(Vector3(0.0, -_steer_in.x * STEER_TORQUE * sp, 0.0))
	# 船锚：强水阻把船拉住（物理阻尼，不是瞬移锁死）
	if anchor_down:
		state.linear_velocity = state.linear_velocity.lerp(Vector3.ZERO, clampf(dt * 4.0, 0.0, 1.0))
		state.angular_velocity = state.angular_velocity.lerp(Vector3.ZERO, clampf(dt * 5.0, 0.0, 1.0))

func _physics_process(_delta: float) -> void:
	if raft_body == null: return
	var old_pos := raft_pos
	var old_yaw := raft_yaw
	var tr: Transform3D = raft_body.global_transform
	var eul: Vector3 = tr.basis.get_euler()
	raft_pos = Vector2(tr.origin.x, tr.origin.z)
	raft_yaw = eul.y
	_raft_heave = tr.origin.y
	_raft_pitch = eul.x
	_raft_roll = eul.z
	raft_vel = Vector2(raft_body.linear_velocity.x, raft_body.linear_velocity.z)
	if raft_root:
		raft_root.position = Vector3(0.0, _raft_heave, 0.0)
		raft_root.rotation = Vector3(_raft_pitch, 0.0, _raft_roll)
	# 玩家站在岛上时固定在世界坐标（不随木筏漂走）；站在木筏上则随木筏移动
	if state == "playing" and (old_pos != raft_pos or old_yaw != raft_yaw):
		if not _on_raft(ppos.x, ppos.z):
			var w := _local_to_world_at(Vector2(ppos.x, ppos.z), old_pos, old_yaw)
			var nl := _world_to_local_at(w, raft_pos, raft_yaw)
			ppos.x = nl.x
			ppos.z = nl.y
			yaw -= raft_yaw - old_yaw

func _setup_shark() -> void:
	shark_node = Models.make_shark()
	shark_node.visible = false
	add_child(shark_node)

func _setup_hand() -> void:
	if hand_model:
		hand_model.queue_free()
	hand_model = Models.make_hand_tool(tool)
	hand_root.add_child(hand_model)

func _update_sun(dt: float) -> void:
	var h := fposmod(tod / DAY_LEN * 24.0, 24.0)
	var a := (h - 6.0) / 24.0 * TAU
	var elev := sin(a)
	var sun_dir := Vector3(cos(a) * 0.62, elev, -0.55 - cos(a) * 0.18).normalized()
	var day_f := smoothstep(-0.1, 0.22, elev)
	var dusk := clampf(1.0 - absf(elev) / 0.42, 0.0, 1.0) * smoothstep(-0.32, -0.05, elev)
	var top := Color(0.02, 0.04, 0.11).lerp(Color(0.16, 0.38, 0.74), day_f).lerp(Color(0.3, 0.28, 0.5), dusk * 0.55)
	var hor := Color(0.05, 0.08, 0.15).lerp(Color(0.56, 0.77, 0.91), day_f).lerp(Color(0.98, 0.55, 0.3), dusk * 0.85)
	sky_mat.sky_top_color = top
	sky_mat.sky_horizon_color = hor
	sky_mat.ground_bottom_color = hor.darkened(0.55)
	sky_mat.ground_horizon_color = hor
	env.fog_light_color = hor
	env.ambient_light_energy = lerpf(0.2, 0.7, day_f)
	env.ambient_light_color = Color(0.3, 0.38, 0.55).lerp(Color(0.78, 0.84, 0.95), day_f).lerp(Color(0.95, 0.62, 0.45), dusk * 0.5)
	sun.light_energy = 0.06 + 1.22 * pow(smoothstep(-0.02, 0.3, elev), 0.75)
	var sun_col := Color(1.0, 0.95, 0.85).lerp(Color(1.0, 0.62, 0.35), dusk * 0.7)
	sun.light_color = sun_col
	var _c := cos(raft_yaw); var _s := sin(raft_yaw)
	var sun_local := Vector3(sun_dir.x * _c - sun_dir.z * _s, sun_dir.y, sun_dir.x * _s + sun_dir.z * _c)
	sun.look_at_from_position(sun_local * 60.0, Vector3.ZERO, Vector3.UP)
	if ocean_mat:
		ocean_mat.set_shader_parameter("u_sky_hor", hor)
		ocean_mat.set_shader_parameter("u_sky_top", top)
		ocean_mat.set_shader_parameter("u_sun_col", sun_col)
		ocean_mat.set_shader_parameter("u_sun_dir", sun_dir)
		_ocean_set_time_colors(day_f, dusk)

func _ocean_set_time_colors(day_f: float, dusk: float) -> void:
	# 水体三色随昼夜变化：深处墨蓝、浪峰中蓝、浅滩青绿（黄昏掺一点暖色）
	var deep := Color(0.040, 0.220, 0.400) * lerpf(0.16, 1.0, day_f)
	var mid := Color(0.065, 0.310, 0.500) * lerpf(0.16, 1.0, day_f)
	var lagoon := Color(0.150, 0.520, 0.520) * lerpf(0.18, 1.0, day_f)
	deep = deep.lerp(Color(0.140, 0.090, 0.160), dusk * 0.35)
	mid = mid.lerp(Color(0.380, 0.230, 0.300), dusk * 0.35)
	lagoon = lagoon.lerp(Color(0.460, 0.330, 0.360), dusk * 0.30)
	ocean_mat.set_shader_parameter("u_deep", deep)
	ocean_mat.set_shader_parameter("u_mid", mid)
	ocean_mat.set_shader_parameter("u_lagoon", lagoon)

# ============================================================ 木筏 / 地块
func tkey(gx: int, gz: int) -> String:
	return "%d,%d" % [gx, gz]

func add_tile(gx: int, gz: int, bites := 0, seed_v := -1) -> Dictionary:
	var k := tkey(gx, gz)
	if tiles.has(k): return tiles[k]
	var sv := seed_v if seed_v >= 0 else absi(gx * 7 + gz * 3 + 5)
	var node := Models.make_tile(sv)
	var x := gx * TILE - 1.0
	var z := gz * TILE - 1.0
	node.position = Vector3(x, DECK_Y, z)
	if raft_root: raft_root.add_child(node)
	else: add_child(node)
	var t := {"gx": gx, "gz": gz, "x": x, "z": z, "node": node, "structure": null, "bites": bites, "edges": {}, "corners": {}, "ceiling": null}
	tiles[k] = t
	_rebuild_raft_shape()
	return t

func init_raft() -> void:
	for bp in blueprints:
		if bp.node and is_instance_valid(bp.node): bp.node.queue_free()
	blueprints.clear()
	storage_tile = null
	for k in tiles.keys():
		var t = tiles[k]
		if t.structure:
			t.structure.node.queue_free()
		t.node.queue_free()
	tiles.clear()
	for c in [[0, 0], [1, 0], [0, 1], [1, 1]]:
		add_tile(c[0], c[1])

func tile_at_world(x: float, z: float):
	var gx := int(floor((x + 1.0) / TILE + 0.5))
	var gz := int(floor((z + 1.0) / TILE + 0.5))
	var k := tkey(gx, gz)
	if tiles.has(k): return tiles[k]
	return null

func place_structure(tile: Dictionary, type: String, data = null) -> void:
	if tile == null or tile.structure != null: return
	var node: Node3D
	var st := {"type": type, "node": node}
	match type:
		"purifier":
			node = Models.make_purifier()
			st["fuel"] = 0.0
			st["progress"] = 0.0
			st["ready"] = 0
			st["water"] = node.get_node("Water")
			st["ember"] = node.get_node("Ember")
		"grill":
			node = Models.make_grill()
			st["fuel"] = 0.0
			st["slots"] = [{"item": "", "t": 0.0}, {"item": "", "t": 0.0}, {"item": "", "t": 0.0}]
			st["ember"] = node.get_node("Ember")
			st["slot_nodes"] = [node.get_node("Slots/Slot0"), node.get_node("Slots/Slot1"), node.get_node("Slots/Slot2")]
		"net":
			node = Models.make_net()
			st["stored"] = 0
			st["timer"] = 8.0
			st["bundle"] = node.get_node("Bundle")
		"storage":
			node = Models.make_piece("storage")
			st["items"] = {}
			st["built"] = true
		"cropplot":
			node = Models.make_piece("cropplot")
			st["plant"] = ""
			st["g"] = 0.0
			st["sprout"] = node.get_node("Sprout")
			st["built"] = true
		_:
			return
	st.node = node
	if data is Dictionary:
		for key in data.keys():
			if key == "slots":
				for i in mini(3, data.slots.size()):
					st.slots[i] = {"item": data.slots[i].get("item", ""), "t": float(data.slots[i].get("t", 0.0))}
			elif key in st and key != "node" and key != "sprout":
				st[key] = data[key]
	node.position = Vector3(tile.x, DECK_Y, tile.z)
	if raft_root: raft_root.add_child(node)
	else: add_child(node)
	tile.structure = st
	_refresh_structure_visual(tile)

func remove_tile(t: Dictionary) -> void:
	var k := tkey(t.gx, t.gz)
	if not tiles.has(k): return
	if t.structure:
		if t.structure.node: t.structure.node.queue_free()
		t.structure = null
	t.node.queue_free()
	tiles.erase(k)
	_rebuild_raft_shape()

func _refresh_structure_visual(tile: Dictionary) -> void:
	var st = tile.structure
	if st == null: return
	if st.type == "purifier":
		var lvl: float = clampf(float(st.ready) * 0.25 + float(st.progress) * 0.25, 0.0, 1.0)
		var w: MeshInstance3D = st.water
		w.visible = lvl > 0.02
		var sy: float = maxf(0.02, lvl)
		w.scale = Vector3(1.0, sy, 1.0)
		w.position = (w.get_meta("base_pos", Vector3(0.0, 0.15, 0.0)) as Vector3) + Vector3(0.0, 0.15 * lvl, 0.0)
		var running: bool = st.fuel > 0.0 and st.ready < 4
		st.ember.visible = running
	elif st.type == "grill":
		st.ember.visible = st.fuel > 0.0
		var vsig := ""
		for sv in st.slots: vsig += "%s:%.2f|" % [sv.item, sv.t]
		if st.get("vis_sig", "") == vsig:
			return
		st["vis_sig"] = vsig
		for i in 3:
			var sn = st.slot_nodes[i]
			for c in sn.get_children():
				sn.remove_child(c)
				c.queue_free()
			var item: String = st.slots[i].item
			if item == "":
				continue
			var cooked: bool = G.COOK_MAP.get(item, "") == item or (item in G.COOK_MAP.values())
			if G.COOK_MAP.has(item) and float(st.slots[i].t) >= 1.0:
				cooked = true
			var col := Color(0.62, 0.7, 0.74)
			var sz := Vector3(0.2, 0.07, 0.1)
			if item.contains("fish") or item.contains("pomfret") or item.contains("tilapia") or item.contains("mackerel") or item.contains("salmon"):
				col = Color(0.8, 0.62, 0.36) if cooked else Color(0.5, 0.66, 0.78)
				sz = Vector3(0.26, 0.08, 0.11)
			elif item.contains("potato"):
				col = Color(0.78, 0.58, 0.28) if cooked else Color(0.76, 0.64, 0.38)
				sz = Vector3(0.16, 0.09, 0.12)
			elif item.contains("beet"):
				col = Color(0.55, 0.26, 0.22) if cooked else Color(0.58, 0.16, 0.22)
				sz = Vector3(0.13, 0.1, 0.13)
			elif item.contains("shark"):
				col = Color(0.66, 0.44, 0.26) if cooked else Color(0.72, 0.56, 0.56)
				sz = Vector3(0.3, 0.11, 0.16)
			Models.box(sn, sz, Vector3(0, 0, 0), col)
	elif st.type == "net":
		st.bundle.visible = int(st.stored) > 0
	elif st.type == "cropplot":
		_refresh_crop_visual(st)

func _refresh_crop_visual(st) -> void:
	var sp = st.get("sprout")
	if sp == null or not is_instance_valid(sp): return
	for c in sp.get_children():
		sp.remove_child(c)
		c.queue_free()
	if String(st.get("plant", "")) == "": return
	var g: float = clampf(float(st.get("g", 0.0)), 0.0, 1.0)
	var h: float = 0.08 + 0.5 * g
	var col := Color(0.3, 0.62, 0.24)
	match String(st.plant):
		"watermelon": col = Color(0.24, 0.52, 0.2)
		"pineapple": col = Color(0.42, 0.6, 0.2)
		"strawberry": col = Color(0.3, 0.62, 0.26)
	Models.cyl(sp, 0.018 + 0.014 * g, 0.028 + 0.018 * g, h, Vector3(0.0, h * 0.5, 0.0), Color.WHITE, Vector3.ZERO, 7, 0.0, 0.9, Models.mat(col, 0.85))
	for i in 3:
		var a: float = float(i) * TAU / 3.0 + 0.4
		var ll: float = 0.14 + 0.2 * g
		Models.box(sp, Vector3(0.05 + 0.05 * g, 0.018 + 0.018 * g, ll), Vector3(sin(a) * ll * 0.42, h * 0.8 + 0.02, cos(a) * ll * 0.42), col, Vector3(-0.5, a, 0.0))
	if g >= 1.0:
		var fc := Color(0.86, 0.3, 0.24)
		match String(st.plant):
			"potato": fc = Color(0.78, 0.62, 0.34)
			"beet": fc = Color(0.62, 0.14, 0.2)
			"watermelon": fc = Color(0.2, 0.5, 0.22)
			"pineapple": fc = Color(0.85, 0.66, 0.2)
		Models.box(sp, Vector3(0.17, 0.15, 0.17), Vector3(0.0, h * 0.62, 0.2), fc, Vector3(0.2, 0.6, 0.1))
		Models.box(sp, Vector3(0.14, 0.13, 0.14), Vector3(0.11, h * 0.5, -0.17), fc, Vector3(-0.1, 0.3, 0.15))

func _refresh_cropplot_lids() -> void:
	for k in tiles.keys():
		var st = tiles[k].structure
		if st != null and st.type == "storage":
			var lid = st.node.get_node_or_null("Lid")
			if lid:
				lid.rotation.x = -1.05 if (storage_tile == tiles[k]) else 0.0
			# 箱底不动

# ============================================================ 漂浮物
func random_debris_type() -> String:
	var r := rng.randf()
	if r < 0.3: return "plank"
	if r < 0.5: return "plastic"
	if r < 0.68: return "palm_leaf"
	if r < 0.82: return "scrap"
	if r < 0.92: return "barrel"
	return "crate"

func spawn_debris(type: String, x: float, z: float) -> Dictionary:
	var node := Models.make_debris(type)
	node.position = Vector3(x, 0.02, z)
	node.rotation.y = rng.randf() * TAU
	add_child(node)
	var d := {"node": node, "type": type, "x": x, "z": z, "phase": rng.randf() * TAU}
	debris.append(d)
	return d

func populate_debris() -> void:
	_debris_yaw = raft_yaw
	for d in debris:
		d.node.queue_free()
	debris.clear()
	for i in 12:
		var x := (rng.randf() - 0.5) * 34.0
		if absf(x) < 3.0: x += 4.0 * signf(x + 0.01)
		var z := -4.0 - rng.randf() * 38.0
		spawn_debris(random_debris_type(), x, z)

func remove_debris(d: Dictionary) -> void:
	var i := debris.find(d)
	if i >= 0: debris.remove_at(i)
	d.node.queue_free()

# ============================================================ 游戏流程
func start_new_game() -> void:
	init_raft()
	inv = {"plank": 3, "palm_leaf": 3, "plastic": 1}
	tools = {"rod": false, "spear": false, "axe": false}
	tool = "hook"
	build_rot = 0
	storage_tile = null
	for tr in palms:
		tr["dead"] = false
		tr["hits"] = 3
		if tr.node and is_instance_valid(tr.node): tr.node.visible = true
	for pk in island_picks:
		pk["dead"] = false
		pk["timer"] = 0.0
		if pk.node and is_instance_valid(pk.node): pk.node.visible = true
	stats = {"water": 100.0, "food": 100.0, "health": 100.0}
	tod = 8.5 / 24.0 * DAY_LEN
	day = 1
	elapsed = 0.0
	ppos = Vector3(0.0, DECK_Y + EYE_H, 1.0)
	yaw = 0.0
	pitch = -0.3
	_reset_world()
	shark_state = "none"
	shark_node.visible = false
	shark_attack_t = 26.0
	hook_fly = null
	flying_hook.visible = false
	hook_rope.visible = false
	rod_state = "idle"
	rod_line.visible = false
	build_mode = null
	_clear_ghost()
	build_sheet_open = true
	populate_debris()
	_setup_hand()
	ui.hide_all_modals()
	ui._hot_sig = ""
	state = "playing"
	save_game()
	ui.toast("真实物理航行：洋流推着木筏走 · E 升帆/掌舵/抛锚 · 开到小岛旁直接走上沙滩")

func continue_game() -> void:
	if not load_game():
		start_new_game()
		return
	ui.hide_all_modals()
	ui._hot_sig = ""
	state = "playing"
	ui.toast("继续上次的木筏生活")

func back_to_menu() -> void:
	state = "menu"
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	ui.show_menu(FileAccess.file_exists(SAVE_PATH))

func rotate_build() -> void:
	if build_mode != null:
		build_rot = (build_rot + 1) % 4
		_last_ui_sig = ""
		_update_build(0.0)

func toggle_pause() -> void:
	if state == "playing" and not ui.craft_modal.visible and not ui.storage_modal.visible:
		state = "paused"
		ui.open_pause()
		save_game()
	elif state == "paused":
		state = "playing"
		ui.close_pause()

func open_craft() -> void:
	if state != "playing" or ui.pause_modal.visible or ui.dead_modal.visible: return
	ui.open_craft()

func close_craft() -> void:
	ui.close_craft()

func on_craft(id: String) -> void:
	var rec = null
	for r in G.RECIPES:
		if r.id == id: rec = r; break
	if rec == null: return
	if rec.has("tool") and (tools.get(rec.tool, false) or rec.tool == "hammer" or rec.tool == "hook"):
		ui.toast("已经有这个工具了")
		return
	for m in rec.cost.keys():
		if inv.get(m, 0) < rec.cost[m]:
			ui.toast("材料不够")
			return
	for m in rec.cost.keys():
		inv[m] = inv.get(m, 0) - rec.cost[m]
		if inv[m] <= 0: inv.erase(m)
	if rec.has("tool"):
		tools[rec.tool] = true
		ui.toast("制作完成：%s（已加入快捷栏）" % G.TOOLS.filter(func(t): return t.id == rec.tool)[0].name)
	else:
		for o in rec.out.keys():
			inv[o] = inv.get(o, 0) + rec.out[o]
		ui.toast("制作完成：%s" % G.ITEMS[rec.out.keys()[0]].name)
	ui.refresh_craft()

func on_use_item(id: String) -> void:
	if inv.get(id, 0) <= 0: return
	var it = G.ITEMS.get(id, {})
	if not (it.has("food") or it.has("water")): return
	inv[id] -= 1
	if inv[id] <= 0: inv.erase(id)
	if it.has("water"):
		stats.water = minf(100.0, stats.water + it.water)
		ui.toast("喝下 %s，水分 +%d" % [it.name, it.water])
	if it.has("food"):
		stats.food = minf(100.0, stats.food + it.food)
		ui.toast("吃下 %s，饱食 +%d" % [it.name, it.food])
	if id.begins_with("raw_"):
		stats.health = maxf(1.0, stats.health - 4.0)
	ui.refresh_craft()

func respawn() -> void:
	stats = {"water": 55.0, "food": 55.0, "health": 60.0}
	state = "playing"

func set_tool(id: String) -> void:
	if id != "hook" and id != "hammer" and not tools.get(id, false):
		ui.toast("还没有这个工具，先去制作")
		return
	tool = id
	if id != "hammer":
		build_mode = null
		_clear_ghost()
		build_sheet_open = true
		if rod_state != "idle":
			rod_state = "idle"
			rod_bite = false
			rod_line.visible = false
	_setup_hand()
	swing = 0.2

func set_joy(v: Vector2) -> void:
	joy_vec = v

# ============================================================ 输入
func _unhandled_input(event: InputEvent) -> void:
	if state == "paused":
		if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
			toggle_pause()
		return
	if ui.craft_modal and ui.craft_modal.visible:
		if event is InputEventKey and event.pressed and event.keycode in [KEY_ESCAPE, KEY_B, KEY_TAB]:
			close_craft()
		return
	if ui.storage_modal and ui.storage_modal.visible:
		if event is InputEventKey and event.pressed and event.keycode in [KEY_ESCAPE, KEY_E]:
			ui.close_storage()
		return
	if state != "playing" or ui.any_overlay():
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		yaw -= event.relative.x * 0.0022
		pitch -= event.relative.y * 0.0022
		pitch = clampf(pitch, -1.35, 1.35)
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT and not is_touch:
		on_use_pressed()
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_RIGHT and build_mode != null:
		cancel_build()
	elif event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_E: on_interact_pressed()
			KEY_B, KEY_TAB: open_craft()
			KEY_ESCAPE:
				if steer_mode: steer_mode = false
				elif build_mode != null: cancel_build()
				else: toggle_pause()
			KEY_1, KEY_2, KEY_3, KEY_4:
				var idx: int = event.keycode - KEY_1
				var owned := _owned_tools()
				if idx < owned.size(): set_tool(owned[idx].id)
			KEY_H: on_use_pressed()
			KEY_R: rotate_build()
	elif event is InputEventScreenDrag and is_touch:
		if ui.joy and event.index == ui.joy.touch_idx: return
		yaw -= event.relative.x * 0.005
		pitch -= event.relative.y * 0.005
		pitch = clampf(pitch, -1.35, 1.35)

func _owned_tools() -> Array:
	var out: Array = []
	for t in G.TOOLS:
		if t.id in ["rod", "spear", "axe"] and not bool(tools.get(t.id, false)): continue
		out.append(t)
	return out

# ============================================================ 主循环
func _process(delta: float) -> void:
	var dt: float = minf(delta, 0.1)
	time += dt
	if state == "playing" and not ui.any_overlay():
		_update_playing(dt)
	else:
		if state == "playing" and ui.any_overlay():
			_update_hand_only(dt)
	_update_visual_only(dt)
	_update_sun(dt)
	_sync_ui()

func _update_visual_only(dt: float) -> void:
	# 海面 / 小岛随木筏世界坐标与朝向更新
	_update_world_nodes()
	if shark_node.visible:
		shark_node.position = shark_pos
	# 相机
	var bob := Vector3.ZERO
	if state == "playing":
		hand_bob += dt * 7.0
		bob = Vector3(0, sin(hand_bob) * 0.015, 0)
	var shake_v := Vector3.ZERO
	if shake > 0.0:
		shake_v = Vector3(rng.randf_range(-1, 1), rng.randf_range(-1, 1), 0) * shake * 0.08
	var cam_heave: float = _raft_heave if _on_raft(ppos.x, ppos.z) else 0.0
	camera.global_transform = Transform3D(Basis.from_euler(Vector3(pitch, yaw, 0.0)), ppos + shake_v + Vector3(0.0, cam_heave, 0.0))
	if hand_root:
		hand_root.position = Vector3(0.64 + sin(hand_bob * 0.5) * 0.006, -0.56 + bob.y, -0.78)
	# 鼠标捕获
	if not is_touch:
		var want_cursor: bool = (tool == "hammer" and build_mode == null and build_sheet_open)
		if state == "playing" and not ui.any_overlay() and not want_cursor:
			if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
				Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
		else:
			if Input.mouse_mode != Input.MOUSE_MODE_VISIBLE:
				Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)

func _update_playing(dt: float) -> void:
	elapsed += dt
	tod += dt
	if tod >= DAY_LEN:
		tod -= DAY_LEN
		day += 1
	ui.day_label_set(day, int(tod / DAY_LEN * 24.0), int(fposmod(tod / DAY_LEN * 24.0, 1.0) * 60.0))
	shake = maxf(0.0, shake - dt * 2.2)
	use_cd = maxf(0.0, use_cd - dt)
	spear_cd = maxf(0.0, spear_cd - dt)
	swing = maxf(0.0, swing - dt * 3.4)
	# 移动
	var mv := Vector2.ZERO
	if not is_touch:
		if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP): mv.y -= 1.0
		if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN): mv.y += 1.0
		if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT): mv.x -= 1.0
		if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT): mv.x += 1.0
	if joy_vec.length() > 0.08:
		mv += joy_vec
	if mv.length() > 1.0: mv = mv.normalized()
	if not _test_steer:
		_steer_in = mv
	if not steer_mode and mv.length() > 0.01:
		var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
		var right := Vector3(cos(yaw), 0.0, -sin(yaw))
		var dir := (fwd * -mv.y + right * mv.x)
		var spd: float = 2.3 if _in_water() else 3.6
		_try_move(dir * spd * dt)
	# 高度（木筏甲板 / 小岛沙地）
	var gy := _ground_height(ppos.x, ppos.z)
	ppos.y = lerpf(ppos.y, gy + EYE_H, minf(1.0, dt * 12.0))
	# 状态衰减
	stats.water = maxf(0.0, stats.water - dt * 0.2)
	stats.food = maxf(0.0, stats.food - dt * 0.14)
	if stats.water <= 0.0: stats.health -= dt * 1.6
	if stats.food <= 0.0: stats.health -= dt * 1.2
	if stats.water > 35.0 and stats.food > 35.0 and stats.health < 100.0:
		stats.health = minf(100.0, stats.health + dt * 0.35)
	if stats.health <= 0.0:
		_die()
		return
	# 地块/设施
	_update_structures(dt)
	_update_debris(dt)
	_update_shark(dt)
	_update_hook(dt)
	_update_rod(dt)
	_update_hand(dt)
	# 目标与提示
	_update_targets()
	# 建造幽灵
	_update_build(dt)
	# 岛采摘冷却
	island_pick_cd = maxf(0.0, island_pick_cd - dt)
	# 岛上植物采摘后重新长出来
	for pk in island_picks:
		if bool(pk.get("dead", false)):
			pk.timer = float(pk.timer) - dt
			if float(pk.timer) <= 0.0:
				pk.dead = false
				if pk.node and is_instance_valid(pk.node): pk.node.visible = true
	# 自动存档
	save_t += dt
	if save_t > 15.0:
		save_t = 0.0
		save_game()

func _walkable(x: float, z: float) -> bool:
	# 木筏地块
	var gx := int(floor((x + 1.0) / TILE + 0.5))
	var gz := int(floor((z + 1.0) / TILE + 0.5))
	var k := tkey(gx, gz)
	if tiles.has(k):
		var t = tiles[k]
		# 设施阻挡（中心 0.68m 内不可穿过）
		if t.structure:
			var dx: float = x - t.x
			var dz: float = z - t.z
			if dx * dx + dz * dz < 0.62 * 0.62:
				return false
		# 木柱阻挡
		for ck in t.corners.keys():
			var c: Vector3 = _corner_local(String(ck))
			var dx2: float = x - (t.x + c.x)
			var dz2: float = z - (t.z + c.z)
			if dx2 * dx2 + dz2 * dz2 < 0.25 * 0.25:
				return false
		return true
	# 木筏之外：小岛沙滩或大海，全部可去（走出木筏边缘即落水游泳）
	return true

# 岛上某点（raft 本地坐标）的原版地形高度：世界米（海面=0）
func _island_ground(i: int, x: float, z: float) -> float:
	var l := _world_to_local(islands[i].world)
	var k := 7.0 * float(islands[i].scale)
	var v: int = int(islands[i].variant)
	var hn: float = Models.terr_h(v, (x - l.x) / k, (z - l.y) / k)
	return hn / float(Models.TERR_R[v]) * k

func _island_hit(x: float, z: float) -> int:
	for i in islands.size():
		if _island_ground(i, x, z) > 0.08:
			return i
	return -1

func _aim_island_plant():
	if _on_raft(ppos.x, ppos.z): return null
	var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
	var best = null
	var best_d := 3.2
	for pk in island_picks:
		if bool(pk.get("dead", false)): continue
		var n: Node3D = pk.node
		if not is_instance_valid(n) or not n.visible: continue
		var inode: Node3D = islands[int(pk.island)].node
		var gp: Vector3 = inode.position + n.position * inode.scale
		var v := Vector3(gp.x - ppos.x, 0.0, gp.z - ppos.z)
		var d := v.length()
		if d > 3.2 or d < 0.01: continue
		if d > 1.15 and v.normalized().dot(fwd) < 0.35: continue
		if d < best_d:
			best_d = d
			best = pk
	return best

func _pick_island_plant(pk) -> void:
	var id: String = String(pk.loot)
	var got: int = 1
	_give(id, got)
	pk.dead = true
	pk.timer = 45.0
	if pk.node and is_instance_valid(pk.node): pk.node.visible = false
	swing = 1.0
	var msg := "采摘了：%s" % G.ITEMS[id].name
	if id == "mango" and rng.randf() < 0.4:
		_give("mango", 1)
		msg += " ×2"
	ui.toast(msg + "（过一会儿会重新长出来）")

func _ground_height(x: float, z: float) -> float:
	var gx := int(floor((x + 1.0) / TILE + 0.5))
	var gz := int(floor((z + 1.0) / TILE + 0.5))
	if tiles.has(tkey(gx, gz)):
		return DECK_Y
	var ii := _island_hit(x, z)
	if ii >= 0:
		return maxf(0.08, _island_ground(ii, x, z))
	# 海面：游泳浮在水面，眼睛贴着波面随浪起伏
	var wp := _local_to_world(Vector2(x, z))
	return wave_h(wp.x, wp.y, time) - 1.32

func _in_water(x: float = 9999.0, z: float = 9999.0) -> bool:
	var px: float = ppos.x if x > 9000.0 else x
	var pz: float = ppos.z if z > 9000.0 else z
	return not _on_raft(px, pz) and _island_hit(px, pz) < 0

func _on_raft(x: float, z: float) -> bool:
	var gx := int(floor((x + 1.0) / TILE + 0.5))
	var gz := int(floor((z + 1.0) / TILE + 0.5))
	return tiles.has(tkey(gx, gz))

func _edge_of_move(tc, tn, dx: float, dz: float) -> String:
	if tc != null and tn != null:
		if tn.gx > tc.gx: return "e"
		if tn.gx < tc.gx: return "w"
		if tn.gz > tc.gz: return "s"
		if tn.gz < tc.gz: return "n"
	if absf(dx) >= absf(dz):
		return "e" if dx > 0.0 else "w"
	return "s" if dz > 0.0 else "n"

func _edge_blocked(t, edge: String) -> bool:
	var e = t.edges.get(edge)
	if e == null: return false
	if String(e.id) == "door_wood" and bool(e.get("door_open", false)): return false
	return true

func _edge_ok(x0: float, z0: float, x1: float, z1: float) -> bool:
	var tc = tile_at_world(x0, z0)
	var tn = tile_at_world(x1, z1)
	if tc == tn: return true
	var dx: float = x1 - x0
	var dz: float = z1 - z0
	if tc != null:
		if _edge_blocked(tc, _edge_of_move(tc, tn, dx, dz)): return false
	if tn != null:
		var opp := {"n": "s", "s": "n", "e": "w", "w": "e"}
		var e2: String = String(opp.get(_edge_of_move(tc, tn, dx, dz), ""))
		if e2 != "" and _edge_blocked(tn, e2): return false
	return true

func _try_move(dp: Vector3) -> void:
	var nx: float = ppos.x + dp.x
	var nz: float = ppos.z + dp.z
	if _walkable(nx, ppos.z) and _edge_ok(ppos.x, ppos.z, nx, ppos.z):
		ppos.x = nx
	if _walkable(ppos.x, nz) and _edge_ok(ppos.x, ppos.z, ppos.x, nz):
		ppos.z = nz

# ============================================================ 设施更新 / 互动
func _update_structures(dt: float) -> void:
	for k in tiles.keys():
		var t = tiles[k]
		var st = t.structure
		if st == null: continue
		if st.type == "purifier":
			if st.fuel > 0.0 and st.ready < 4:
				st.fuel = maxf(0.0, st.fuel - dt)
				st.progress += dt / 16.0
				if st.progress >= 1.0:
					st.progress = 0.0
					st.ready += 1
					ui.toast("净水器产出 1 份淡水")
			_refresh_structure_visual(t)
		elif st.type == "grill":
			if st.fuel > 0.0:
				st.fuel = maxf(0.0, st.fuel - dt)
				var changed := false
				for s in st.slots:
					if s.item != "" and G.COOK_MAP.has(s.item) and s.t < 1.0:
						s.t = minf(1.0, s.t + dt / 12.0)
						if s.t >= 1.0:
							s.item = G.COOK_MAP[s.item]
							changed = true
				if changed:
					ui.toast("烤架上有食物烤好了")
					_refresh_structure_visual(t)
			st.ember.visible = st.fuel > 0.0
		elif st.type == "net":
			st.timer -= dt
			if st.timer <= 0.0:
				st.timer = 9.0
				if int(st.stored) < 6:
					st.stored += 1
					_refresh_structure_visual(t)
		elif st.type == "cropplot":
			if String(st.plant) != "" and float(st.g) < 1.0:
				st.g = minf(1.0, float(st.g) + dt / (DAY_LEN * 0.6))
				st["vis_t"] = float(st.get("vis_t", 0.0)) + dt
				if float(st.vis_t) > 0.7:
					st.vis_t = 0.0
					_refresh_crop_visual(st)

func _near_structure(dist := 2.7):
	var best = null
	var best_d := dist
	for k in tiles.keys():
		var t = tiles[k]
		if t.structure == null: continue
		var d := Vector2(t.x - ppos.x, t.z - ppos.z).length()
		if d < best_d:
			var to := Vector3(t.x - ppos.x, 0.0, t.z - ppos.z).normalized()
			var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
			if to.dot(fwd) > 0.2 or d < 1.3:
				best = t
				best_d = d
	return best

func _near_nav() -> String:
	var best := ""
	var best_d := 1.6
	var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
	for pair in [["sail", nav_sail], ["wheel", nav_wheel], ["anchor", nav_anchor]]:
		var n: Node3D = pair[1]
		if n == null: continue
		var to := Vector3(n.position.x - ppos.x, 0.0, n.position.z - ppos.z)
		var d := to.length()
		if d < best_d and to.normalized().dot(fwd) > 0.15:
			best_d = d
			best = pair[0]
	return best

func on_interact_pressed() -> void:
	if state != "playing" or ui.any_overlay(): return
	# 0) 航海部件：船帆 / 船舵 / 船锚
	var nt := _near_nav()
	var t = _near_structure()
	if nt != "":
		var nn: Node3D = nav_sail if nt == "sail" else (nav_wheel if nt == "wheel" else nav_anchor)
		var nd: float = Vector2(nn.position.x - ppos.x, nn.position.z - ppos.z).length()
		var sd := 9.0
		if t != null: sd = Vector2(t.x - ppos.x, t.z - ppos.z).length()
		if nd <= sd:
			match nt:
				"sail":
					sail_open = not sail_open
					ui.toast("船帆张开，顺风加速" if sail_open else "收起船帆")
					_refresh_nav_visual()
				"wheel":
					steer_mode = not steer_mode
					ui.toast("掌舵中：A/D 或摇杆左右转向，再按 E 离开" if steer_mode else "离开船舵")
				"anchor":
					anchor_down = not anchor_down
					ui.toast("抛锚停船" if anchor_down else "起锚")
					_refresh_nav_visual()
			return
	# 0.5) 木门开关
	var dr = _near_door()
	if dr != null:
		_toggle_door(dr)
		return
	# 1) 设施互动
	if t != null:
		var st = t.structure
		match st.type:
			"storage":
				_open_storage(t)
				return
			"cropplot":
				_interact_crop(t)
				return
			"purifier":
				if int(st.ready) > 0:
					st.ready -= 1
					inv["fresh_water"] = inv.get("fresh_water", 0) + 1
					ui.toast("取到 1 份淡水")
				elif st.fuel < 20.0:
					if _burn_fuel(st, 26.0):
						ui.toast("净水器点着了，正在净化海水")
					else:
						ui.toast("需要木板或棕榈叶当燃料")
				else:
					ui.toast("正在净化中……")
				_refresh_structure_visual(t)
				return
			"grill":
				var collected: Array = []
				var cooked_count := 0
				for s in st.slots:
					if s.item != "" and (not G.COOK_MAP.has(s.item)):
						inv[s.item] = inv.get(s.item, 0) + 1
						collected.append(G.ITEMS[s.item].name)
						s.item = ""
						s.t = 0.0
						cooked_count += 1
				if cooked_count > 0:
					ui.toast("取下烤好的：%s" % ", ".join(collected))
					_refresh_structure_visual(t)
					return
				# 放入生食
				var raw := ""
				for rid in G.COOK_MAP.keys():
					if inv.get(rid, 0) > 0:
						raw = rid
						break
				var empty_i := -1
				for i in 3:
					if st.slots[i].item == "": empty_i = i; break
				if raw != "" and empty_i >= 0 and st.fuel > 0.0:
					inv[raw] -= 1
					if inv[raw] <= 0: inv.erase(raw)
					st.slots[empty_i] = {"item": raw, "t": 0.0}
					ui.toast("把 %s 放上烤架" % G.ITEMS[raw].name)
					_refresh_structure_visual(t)
					return
				if _burn_fuel(st, 26.0):
					ui.toast("烤架点着了")
					_refresh_structure_visual(t)
					return
				if raw != "" and empty_i >= 0:
					ui.toast("没有燃料，先添木板或棕榈叶")
				else:
					ui.toast("没有可烤的食物或燃料")
				return
			"net":
				var n: int = int(st.stored)
				if n > 0:
					var got := ""
					for i in n:
						var r := rng.randf()
						var id := "plank"
						if r < 0.3: id = "plank"
						elif r < 0.55: id = "plastic"
						elif r < 0.8: id = "palm_leaf"
						elif r < 0.92: id = "scrap"
						else: id = "stone"
						inv[id] = inv.get(id, 0) + 1
						got += G.ITEMS[id].name + " "
					st.stored = 0
					ui.toast("收集网收获：%s" % got)
					_refresh_structure_visual(t)
				else:
					ui.toast("收集网还没网到东西")
				return
	# 2) 小岛采摘：对准岛上的原版植物按 E（芒果树/香蕉丛/菠萝株/西瓜株/土豆株/甜菜根株）
	if not _on_raft(ppos.x, ppos.z):
		var pk = _aim_island_plant()
		if pk != null:
			_pick_island_plant(pk)
			return

func _burn_fuel(st, amount: float) -> bool:
	for fid in G.FUEL_ITEMS:
		if inv.get(fid, 0) > 0:
			inv[fid] -= 1
			if inv[fid] <= 0: inv.erase(fid)
			st.fuel = minf(60.0, float(st.fuel) + amount)
			return true
	return false

# ============================================================ 工具动作
func _update_targets() -> void:
	target_debris = null
	if tool == "hook" and hook_fly == null:
		var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
		var cam_pos := ppos
		var best := 999.0
		for d in debris:
			var v: Vector3 = Vector3(d.x - cam_pos.x, 0.0, d.z - cam_pos.z)
			var dist := v.length()
			if dist < 2.0 or dist > 24.0: continue
			var dot := v.normalized().dot(fwd)
			if dot > 0.86 and dist < best:
				best = dist
				target_debris = d
	target_struct = _near_structure()

func on_use_pressed() -> void:
	if state != "playing" or ui.any_overlay() or use_cd > 0.0: return
	use_cd = 0.28
	swing = 1.0
	match tool:
		"hook":
			if hook_fly != null: return
			if target_debris == null:
				ui.toast("对准海面上的漂浮物，点击「抛钩」")
				return
			hook_fly = {"d": target_debris, "t": 0.0, "state": "out"}
			flying_hook.visible = true
			hook_rope.visible = true
		"rod":
			if rod_state == "idle":
				rod_state = "cast"
				rod_t = 2.0 + rng.randf() * 2.5
				rod_bite = false
				rod_line.visible = true
				ui.toast("抛竿，等待鱼儿上钩……")
			elif rod_state == "cast" and not rod_bite:
				rod_state = "idle"
				rod_line.visible = false
				ui.toast("收竿")
			elif rod_bite:
				rod_state = "idle"
				rod_bite = false
				rod_line.visible = false
				var total_w := 0
				for f in G.FISH_TABLE: total_w += int(f[1])
				var rw := rng.randi() % maxi(1, total_w)
				var got := "raw_fish"
				for f in G.FISH_TABLE:
					got = f[0]
					if rw < int(f[1]): break
					rw -= int(f[1])
				_give(got, 1)
				ui.toast("钓到了：%s" % G.ITEMS[got].name)
		"spear":
			if spear_cd > 0.0: return
			spear_cd = 0.6
			spear_anim = 1.0
			if shark_state != "none" and shark_node.visible:
				var d := Vector3(shark_pos.x - ppos.x, 0.0, shark_pos.z - ppos.z).length()
				if d < 3.8:
					_shark_hit()
		"hammer":
			if build_mode != null:
				on_place()
			else:
				build_sheet_open = not build_sheet_open
		"axe":
			var en = _aim_built()
			if en != null:
				_axe_hit(en)
				return
			var tr = _aim_tree()
			if tr != null:
				_chop_tree(tr)
				return
			ui.toast("对准要拆除的结构，或岛上的棕榈树，再挥斧头")

func _update_hook(dt: float) -> void:
	if hook_fly == null:
		flying_hook.visible = false
		hook_rope.visible = false
		return
	var d: Dictionary = hook_fly.d
	if not is_instance_valid(d.node) or debris.find(d) < 0:
		hook_fly = null
		flying_hook.visible = false
		hook_rope.visible = false
		return
	var cam := ppos + Vector3(0.35, -0.25, 0.0).rotated(Vector3.UP, yaw)
	var target := Vector3(d.x, 0.25, d.z)
	hook_fly.t += dt
	if hook_fly.state == "out":
		var k: float = clampf(hook_fly.t / 0.42, 0.0, 1.0)
		var pos := cam.lerp(target, k)
		pos.y += sin(k * PI) * 1.2
		flying_hook.position = pos
		flying_hook.rotation = Vector3(0.4, yaw, 0.0)
		_place_rope(hook_rope, cam, pos)
		if k >= 1.0:
			hook_fly.state = "back"
			hook_fly.t = 0.0
			_give_debris_loot(d.type)
			remove_debris(d)
	elif hook_fly.state == "back":
		var k2: float = clampf(hook_fly.t / 0.3, 0.0, 1.0)
		var pos2 := target.lerp(cam, k2)
		flying_hook.position = pos2
		_place_rope(hook_rope, cam, pos2)
		if k2 >= 1.0:
			hook_fly = null
			flying_hook.visible = false
			hook_rope.visible = false

func _place_rope(line: MeshInstance3D, a: Vector3, b: Vector3) -> void:
	var mid := (a + b) * 0.5
	var dir := b - a
	var len := dir.length()
	if len < 0.01: return
	line.position = mid
	var up := Vector3.UP if absf(dir.normalized().dot(Vector3.UP)) < 0.98 else Vector3.RIGHT
	line.look_at(b, up)
	line.rotate_object_local(Vector3.RIGHT, PI * 0.5)
	line.scale = Vector3(1, len, 1)

func _give_debris_loot(type: String) -> void:
	var got := ""
	match type:
		"plank":
			var n := 1 + (1 if rng.randf() < 0.4 else 0)
			inv["plank"] = inv.get("plank", 0) + n
			got = "木板 ×%d" % n
		"plastic":
			var n2 := 1 + (1 if rng.randf() < 0.35 else 0)
			inv["plastic"] = inv.get("plastic", 0) + n2
			got = "塑料 ×%d" % n2
		"palm_leaf":
			var n3 := 1 + (1 if rng.randf() < 0.4 else 0)
			inv["palm_leaf"] = inv.get("palm_leaf", 0) + n3
			got = "棕榈叶 ×%d" % n3
		"scrap":
			inv["scrap"] = inv.get("scrap", 0) + 1
			got = "废铁 ×1"
			if rng.randf() < 0.35:
				inv["plastic"] = inv.get("plastic", 0) + 1
				got += " 塑料 ×1"
		"barrel":
			inv["plastic"] = inv.get("plastic", 0) + 2
			inv["scrap"] = inv.get("scrap", 0) + 1
			got = "塑料 ×2 废铁 ×1"
		"crate":
			inv["plank"] = inv.get("plank", 0) + 1
			inv["scrap"] = inv.get("scrap", 0) + 1
			inv["plastic"] = inv.get("plastic", 0) + 1
			got = "木板 ×1 废铁 ×1 塑料 ×1"
			if rng.randf() < 0.3:
				inv["stone"] = inv.get("stone", 0) + 1
				got += " 石头 ×1"
	ui.toast("打捞到：" + got)

func _update_rod(dt: float) -> void:
	if rod_state == "cast":
		rod_t -= dt
		var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
		var a := ppos + (fwd * 1.1 + Vector3(0, -0.35, 0))
		var b := Vector3(ppos.x + fwd.x * 7.0, 0.12, ppos.z + fwd.z * 7.0)
		_place_rope(rod_line, a, b)
		if rod_t <= 0.0:
			rod_bite = true
			ui.toast("有鱼咬钩了！点击「使用」收竿")
			shake = maxf(shake, 0.3)

func _update_hand(dt: float) -> void:
	if hand_root == null: return
	var s := sin(swing * PI)
	var rot_deg := Vector3(-52.0, 20.0, 42.0)
	match tool:
		"hook":
			rot_deg.x -= s * 38.0
		"rod":
			rot_deg.x -= s * 22.0
		"spear":
			rot_deg.x -= s * 30.0
			hand_root.position.z = -0.62 - s * 0.28
		"hammer":
			rot_deg.x -= s * 55.0
		"axe":
			rot_deg.x -= s * 50.0
	hand_root.rotation_degrees = hand_root.rotation_degrees.lerp(rot_deg, minf(1.0, dt * 18.0))
	if tool != "spear":
		hand_root.position.z = -0.62

func _update_hand_only(dt: float) -> void:
	swing = maxf(0.0, swing - dt * 3.4)
	_update_hand(dt)

func _update_debris(dt: float) -> void:
	# 物资固定在世界坐标里：木筏转向时，本地坐标要反向旋转，不能跟着船一起转
	var dyaw: float = raft_yaw - _debris_yaw
	_debris_yaw = raft_yaw
	var cd := cos(dyaw); var sd := sin(dyaw)
	var c := cos(raft_yaw); var s := sin(raft_yaw)
	var flow := WIND_DIR * 0.26
	var relw := flow - raft_vel
	var rel := Vector2(relw.x * c - relw.y * s, relw.x * s + relw.y * c)
	for i in range(debris.size() - 1, -1, -1):
		var d = debris[i]
		if absf(dyaw) > 0.000001:
			var rx: float = d.x * cd - d.z * sd
			var rz: float = d.x * sd + d.z * cd
			d.x = rx; d.z = rz
		d.x += rel.x * dt
		d.z += rel.y * dt
		if d.z > 26.0 or absf(d.x) > 34.0 or d.z < -70.0:
			# 漂出木筏周围，回收重生
			d.x = (rng.randf() - 0.5) * 38.0
			if absf(d.x) < 3.2: d.x += 5.0 * (1.0 if d.x >= 0 else -1.0)
			d.z = -36.0 - rng.randf() * 16.0
		var bob := 0.02 + sin(time * 1.6 + d.phase) * 0.05
		d.node.position = Vector3(d.x, bob, d.z)
		d.node.rotation.y += dt * 0.15

# ============================================================ 鲨鱼
func _update_shark(dt: float) -> void:
	if shark_state == "none":
		shark_attack_t -= dt
		if shark_attack_t <= 0.0:
			shark_ang = rng.randf() * TAU
			shark_state = "circle"
			shark_t = 0.0
			shark_attack_t = 12.0 + rng.randf() * 8.0
			shark_node.visible = true
			ui.toast("水面下有鲨鱼在绕圈……")
		return
	if not shark_node.visible: return
	shark_t += dt
	var origin := Vector3.ZERO
	match shark_state:
		"circle":
			var radius := 12.0
			shark_ang += 0.22 * dt
			shark_pos = Vector3(cos(shark_ang) * radius, -0.4, sin(shark_ang) * radius)
			var tang := Vector3(-sin(shark_ang), 0.0, cos(shark_ang))
			shark_node.rotation.y = atan2(tang.x, tang.z)
			shark_attack_t -= dt
			if shark_attack_t <= 0.0 and tiles.size() > 0:
				var keys := tiles.keys()
				var tk = tiles[keys[rng.randi() % keys.size()]]
				shark_target = tk
				var out := Vector3(tk.x, 0.0, tk.z)
				if out.length() < 0.1: out = Vector3(1, 0, 0)
				shark_from = shark_pos
				shark_to = Vector3(tk.x, -0.25, tk.z) + out.normalized() * 1.45
				shark_state = "approach"
				shark_t = 0.0
				ui.toast("鲨鱼游过来了！")
		"approach":
			var k: float = clampf(shark_t / 2.2, 0.0, 1.0)
			shark_pos = shark_from.lerp(shark_to, k)
			var dir := (shark_to - shark_from)
			if dir.length() > 0.01:
				shark_node.rotation.y = atan2(dir.x, dir.z)
			shake = maxf(shake, 0.15)
			if k >= 1.0:
				shark_state = "bite"
				shark_t = 2.6
		"bite":
			shark_t -= dt
			shake = maxf(shake, 0.55)
			shark_pos = shark_to + Vector3(sin(time * 22.0) * 0.16, sin(time * 14.0) * 0.12, cos(time * 20.0) * 0.12)
			if shark_t <= 0.0:
				if shark_target != null and tiles.has(tkey(shark_target.gx, shark_target.gz)):
					var tk2 = tiles[tkey(shark_target.gx, shark_target.gz)]
					tk2.bites += 1
					if tk2.bites >= 3:
						remove_tile(tk2)
						ui.toast("一块木筏地基被鲨鱼咬散了！")
					else:
						ui.toast("鲨鱼啃了木筏一口（%d/3）" % tk2.bites)
						shake = 1.0
				shark_state = "retreat"
				shark_t = 0.0
				shark_attack_t = 20.0 + rng.randf() * 10.0
		"retreat":
			var k2: float = clampf(shark_t / 1.6, 0.0, 1.0)
			var back := shark_pos.normalized() * 14.0
			back.y = -0.45
			shark_pos = shark_pos.lerp(back, k2 * 0.4 + dt)
			var d2 := shark_pos.normalized()
			shark_node.rotation.y = atan2(d2.x, d2.z)
			if k2 >= 1.0:
				shark_state = "circle"
				shark_ang = atan2(shark_pos.z, shark_pos.x)
		"flee":
			shark_t -= dt
			var away := shark_pos.normalized() * (14.0 + (10.0 - shark_t) * 1.2)
			away.y = -0.6
			shark_pos = away
			shark_node.rotation.y = atan2(shark_pos.x, shark_pos.z)
			if shark_t <= 0.0:
				shark_state = "circle"
				shark_attack_t = 22.0
				shark_ang = atan2(shark_pos.z, shark_pos.x)
	shark_node.position = shark_pos
	shark_node.position.y += sin(time * 3.0) * 0.05

func _shark_hit() -> void:
	shark_state = "flee"
	shark_t = 10.0
	shake = 0.8
	ui.toast("刺中了鲨鱼！它逃走了")
	inv["raw_shark"] = inv.get("raw_shark", 0) + 1

# ============================================================ 建造模式
func _ghost_mat(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = c
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

func _bp_material() -> StandardMaterial3D:
	if bp_mat == null:
		bp_mat = _ghost_mat(Color(0.26, 0.6, 1.0, 0.42))
	return bp_mat

func _make_piece_node(id: String) -> Node3D:
	match id:
		"foundation": return Models.make_tile(3)
		"purifier": return Models.make_purifier()
		"grill": return Models.make_grill()
		"net": return Models.make_net()
	return Models.make_piece(id)

func _make_ghost(id: String) -> Node3D:
	ghost_mat_g = _ghost_mat(Color(0.45, 0.85, 1.0, 0.5))
	ghost_mat_r = _ghost_mat(Color(0.95, 0.32, 0.26, 0.5))
	var n: Node3D = _make_piece_node(id)
	if n == null: n = Node3D.new()
	_apply_override(n, ghost_mat_g)
	return n

func _make_structure_model(id: String) -> Node3D:
	return _make_piece_node(id)

func _apply_override(n: Node, mat: Material) -> void:
	if n is MeshInstance3D:
		n.material_override = mat
	for c in n.get_children(): _apply_override(c, mat)

func _clear_ghost() -> void:
	if ghost:
		ghost.queue_free()
		ghost = null
	build_candidate = {}

func on_build_select(id: String) -> void:
	build_mode = {"id": id}
	_last_ui_sig = ""
	if ui: ui.sel_build = id
	_clear_ghost()
	ghost = _make_ghost(id)
	ghost.visible = false
	add_child(ghost)
	_update_build(0.0)

func cancel_build() -> void:
	build_mode = null
	_clear_ghost()

func _can_afford(cost: Dictionary) -> bool:
	for m in cost.keys():
		if inv.get(m, 0) < cost[m]: return false
	return true

func _pay(cost: Dictionary) -> void:
	for m in cost.keys():
		inv[m] = inv.get(m, 0) - cost[m]
		if inv[m] <= 0: inv.erase(m)

func _give(id: String, n: int) -> void:
	inv[id] = inv.get(id, 0) + n

func _cost_missing_text(cost: Dictionary) -> String:
	var parts: Array = []
	for m in cost.keys():
		var lack: int = int(cost[m]) - int(inv.get(m, 0))
		if lack > 0: parts.append("%s ×%d" % [G.ITEMS[m].name, lack])
	return "、".join(parts) if parts.size() > 0 else "材料不足"

func _build_def(id: String) -> Dictionary:
	for b in G.BUILDS:
		if b.id == id: return b
	return G.BUILDS[0]

# ---------------------------------------------------------------- 建筑插槽几何
func _edge_key(dx: float, dz: float) -> String:
	if absf(dx) >= absf(dz):
		return "e" if dx > 0.0 else "w"
	return "s" if dz > 0.0 else "n"

func _edge_local(edge: String) -> Array:
	match edge:
		"n": return [Vector3(0.0, 0.0, -TILE * 0.5 + 0.08), 0.0]
		"s": return [Vector3(0.0, 0.0, TILE * 0.5 - 0.08), 0.0]
		"w": return [Vector3(-TILE * 0.5 + 0.08, 0.0, 0.0), PI * 0.5]
	return [Vector3(TILE * 0.5 - 0.08, 0.0, 0.0), PI * 0.5]

func _corner_key(dx: float, dz: float) -> String:
	return ("n" if dz < 0.0 else "s") + ("w" if dx < 0.0 else "e")

func _corner_local(key: String) -> Vector3:
	var sx := -1.0 if key.contains("w") else 1.0
	var sz := -1.0 if key.contains("n") else 1.0
	return Vector3(sx * (TILE * 0.5 - 0.10), 0.0, sz * (TILE * 0.5 - 0.10))

func _aim_dir() -> Vector3:
	return Vector3(-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch))

func _aim_on_plane(y: float, maxd: float) -> Vector3:
	var dir := _aim_dir()
	if absf(dir.y) < 0.02: return Vector3.INF
	var t: float = (y - ppos.y) / dir.y
	if t < 0.0 or t > maxd: return Vector3.INF
	return ppos + dir * t

func _bp_busy(t, kind: String, slot: String) -> bool:
	for bp0 in blueprints:
		if bp0.get("tile") == t and String(bp0.kind) == kind and String(bp0.get("slot", "")) == slot:
			return true
	return false

# ---------------------------------------------------------------- 建造幽灵 / 蓝图候选
func _update_build(dt: float) -> void:
	if build_mode == null or ui.any_overlay():
		if ghost: ghost.visible = false
		return
	if _aim_bp() != null:
		# 正在瞄准已有的施工蓝图：藏起新幽灵，避免重叠
		build_candidate = {}
		if ghost: ghost.visible = false
		return
	var b := _build_def(build_mode.id)
	var kind: String = b.get("kind", "facility")
	var cand := {"valid": false}
	if kind == "foundation":
		# 在已有地块旁找离准星最近的一块空位
		var best_d := 999.0
		var cands := {}
		for k in tiles.keys():
			var t = tiles[k]
			for off in [[1, 0], [-1, 0], [0, 1], [0, -1]]:
				var gx: int = t.gx + off[0]
				var gz: int = t.gz + off[1]
				var ck := tkey(gx, gz)
				if tiles.has(ck) or cands.has(ck): continue
				var pending := false
				for bp0 in blueprints:
					if bp0.kind == "foundation" and int(bp0.gx) == gx and int(bp0.gz) == gz: pending = true
				if pending: continue
				cands[ck] = Vector2(gx, gz)
		if cands.size() > 0:
			var hit := _aim_on_deck(7.5)
			var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
			var aim_pt := Vector2(hit.x, hit.z) if hit != Vector3.INF else Vector2(ppos.x + fwd.x * 2.4, ppos.z + fwd.z * 2.4)
			var best := Vector2.ZERO
			for c in cands.values():
				var wx: float = c.x * TILE - 1.0
				var wz: float = c.y * TILE - 1.0
				var dd := Vector2(wx, wz).distance_to(aim_pt)
				if dd < best_d:
					best_d = dd
					best = c
			var bx: float = best.x * TILE - 1.0
			var bz: float = best.y * TILE - 1.0
			if Vector2(bx, bz).distance_to(aim_pt) < 4.2:
				cand = {"valid": true, "gx": int(best.x), "gz": int(best.y), "pos": Vector3(bx, DECK_Y, bz), "tile": null, "kind": "foundation", "rot": 0.0, "local": Vector3.ZERO}
	elif kind == "edge" or kind == "corner" or kind == "top":
		var hit2 := _aim_on_deck(8.0)
		if hit2 != Vector3.INF:
			var t2 = tile_at_world(hit2.x, hit2.z)
			if t2 != null:
				var dx: float = hit2.x - t2.x
				var dz: float = hit2.z - t2.z
				if kind == "edge":
					var ek := _edge_key(dx, dz)
					if not t2.edges.has(ek) and not _bp_busy(t2, "edge", ek):
						var el: Array = _edge_local(ek)
						cand = {"valid": true, "gx": t2.gx, "gz": t2.gz, "tile": t2, "kind": "edge", "slot": ek,
							"local": el[0], "pos": Vector3(t2.x + el[0].x, DECK_Y, t2.z + el[0].z), "rot": float(el[1])}
				elif kind == "corner":
					var ck2 := _corner_key(dx, dz)
					if not t2.corners.has(ck2) and not _bp_busy(t2, "corner", ck2):
						var cl := _corner_local(ck2)
						cand = {"valid": true, "gx": t2.gx, "gz": t2.gz, "tile": t2, "kind": "corner", "slot": ck2,
							"local": cl, "pos": Vector3(t2.x + cl.x, DECK_Y, t2.z + cl.z), "rot": 0.0}
				else:
					if t2.ceiling == null and not _bp_busy(t2, "top", "ceiling") and (t2.edges.size() > 0 or t2.corners.size() > 0):
						var rot: float = 0.0 if b.id == "floor" else float(build_rot) * PI * 0.5
						cand = {"valid": true, "gx": t2.gx, "gz": t2.gz, "tile": t2, "kind": "top", "slot": "ceiling",
							"local": Vector3(0.0, TOP_H, 0.0), "pos": Vector3(t2.x, DECK_Y + TOP_H, t2.z), "rot": rot}
	else:
		var hit3 := _aim_on_deck(6.5)
		if hit3 != Vector3.INF:
			var t3 = tile_at_world(hit3.x, hit3.z)
			if t3 != null and t3.structure == null and not _bp_busy(t3, "facility", "") and Vector2(hit3.x - t3.x, hit3.z - t3.z).length() < 0.95:
				cand = {"valid": true, "gx": t3.gx, "gz": t3.gz, "tile": t3, "kind": "facility", "slot": "structure",
					"local": Vector3(0.0, 0.0, 0.0), "pos": Vector3(t3.x, DECK_Y, t3.z), "rot": 0.0}
	if cand.valid and not _can_afford(b.cost):
		cand["afford"] = false
		cand.valid = false
	build_candidate = cand
	if ghost:
		ghost.visible = cand.valid or cand.has("pos")
		if cand.has("pos"):
			ghost.position = cand.pos
			ghost.rotation.y = cand.get("rot", 0.0)
		_apply_override(ghost, ghost_mat_g if cand.valid else ghost_mat_r)

func _aim_on_deck(maxd: float) -> Vector3:
	return _aim_on_plane(DECK_Y, maxd)

# ---------------------------------------------------------------- 蓝图 → 敲击施工
func _entry_world_pos(t, slot: String) -> Vector3:
	if slot.begins_with("edge:"):
		var l: Array = _edge_local(slot.substr(5))
		return Vector3(t.x + l[0].x, DECK_Y, t.z + l[0].z)
	elif slot.begins_with("corner:"):
		var c: Vector3 = _corner_local(slot.substr(7))
		return Vector3(t.x + c.x, DECK_Y, t.z + c.z)
	elif slot == "ceiling":
		return Vector3(t.x, DECK_Y + TOP_H, t.z)
	return Vector3(t.x, DECK_Y, t.z)

func _bp_pos(bp: Dictionary) -> Vector3:
	if bp.kind == "foundation":
		return Vector3(bp.pos.x, DECK_Y, bp.pos.z)
	var t = bp.get("tile")
	if t == null: return Vector3.ZERO
	var l: Vector3 = bp.get("local", Vector3.ZERO)
	return Vector3(t.x + l.x, DECK_Y + l.y, t.z + l.z)

func _bp_at_point(p: Vector3, max_d: float):
	var best = null
	var best_d := max_d
	for bp in blueprints:
		var pos := _bp_pos(bp)
		var d := Vector2(p.x - pos.x, p.z - pos.z).length()
		if bp.kind == "top":
			d = maxf(d - 0.6, 0.0)
		if d < best_d:
			best_d = d
			best = bp
	return best

func _aim_bp():
	var bp = null
	var p1 := _aim_on_deck(7.0)
	if p1 != Vector3.INF:
		bp = _bp_at_point(p1, 1.0)
	if bp == null and pitch > 0.12:
		var p2 := _aim_on_plane(DECK_Y + TOP_H, 7.0)
		if p2 != Vector3.INF:
			bp = _bp_at_point(p2, 1.0)
	return bp

func _place_blueprint(b: Dictionary, cand: Dictionary) -> void:
	var kind: String = b.get("kind", "facility")
	var node := _make_piece_node(b.id)
	if node == null: return
	_apply_override(node, _bp_material())
	var t = cand.get("tile")
	var total: int = int(b.get("hits", 3))
	var bp := {"id": b.id, "kind": kind, "gx": int(cand.get("gx", 0)), "gz": int(cand.get("gz", 0)), "slot": String(cand.get("slot", "")),
		"tile": t, "node": node, "total": total, "left": total, "paid": {}, "pos": Vector3.ZERO, "local": Vector3.ZERO, "rot": 0.0}
	if kind == "foundation":
		if raft_root: raft_root.add_child(node)
		else: add_child(node)
		var px: float = float(cand.pos.x)
		var pz: float = float(cand.pos.z)
		node.position = Vector3(px, DECK_Y, pz)
		bp.pos = Vector3(px, DECK_Y, pz)
	else:
		bp.local = cand.get("local", Vector3.ZERO)
		bp.rot = float(cand.get("rot", 0.0))
		if t != null and t.node:
			t.node.add_child(node)
			node.position = bp.local
			node.rotation.y = bp.rot
		else:
			add_child(node)
			node.position = cand.pos
			node.rotation.y = bp.rot
	blueprints.append(bp)
	_last_ui_sig = ""
	ui.toast("已放置蓝图：%s（左键敲击 %d 次施工，右键取消）" % [b.name, total])

func _complete_bp(bp: Dictionary) -> void:
	var b := _build_def(bp.id)
	var kind: String = bp.kind
	blueprints.erase(bp)
	if kind == "foundation":
		if bp.node and is_instance_valid(bp.node): bp.node.queue_free()
		add_tile(int(bp.gx), int(bp.gz))
		ui.toast("建好了：%s" % b.name)
		return
	var t = bp.tile
	if t == null or not tiles.has(tkey(t.gx, t.gz)):
		if bp.node and is_instance_valid(bp.node): bp.node.queue_free()
		return
	if kind == "edge":
		_apply_override(bp.node, null)
		t.edges[bp.slot] = {"id": bp.id, "node": bp.node, "hits": 3, "door_open": false}
		ui.toast("建好了：%s" % b.name)
	elif kind == "corner":
		_apply_override(bp.node, null)
		t.corners[bp.slot] = {"id": bp.id, "node": bp.node, "hits": 3}
		ui.toast("建好了：%s" % b.name)
	elif kind == "top":
		_apply_override(bp.node, null)
		t.ceiling = {"id": bp.id, "node": bp.node, "hits": 3}
		ui.toast("建好了：%s" % b.name)
	elif kind == "facility":
		if bp.node and is_instance_valid(bp.node): bp.node.queue_free()
		if t.structure == null:
			place_structure(t, bp.id)
			ui.toast("建好了：%s" % b.name)
	_last_ui_sig = ""

func _hit_bp(bp: Dictionary) -> void:
	var b := _build_def(bp.id)
	var total: int = maxi(1, int(bp.total))
	var idx: int = total - int(bp.left)
	var share := {}
	for m in b.cost.keys():
		var need: int = int(b.cost[m])
		var q: int = int(floor(float(need) * float(idx + 1) / float(total))) - int(floor(float(need) * float(idx) / float(total)))
		if q > 0: share[m] = q
	for m in share.keys():
		if int(inv.get(m, 0)) < int(share[m]):
			ui.toast("材料不够：缺 %s" % _cost_missing_text(share))
			return
	for m in share.keys():
		inv[m] = inv.get(m, 0) - int(share[m])
		if inv[m] <= 0: inv.erase(m)
		bp.paid[m] = int(bp.paid.get(m, 0)) + int(share[m])
	bp.left = int(bp.left) - 1
	swing = 1.0
	if int(bp.left) <= 0:
		_complete_bp(bp)
	else:
		ui.toast("%s 施工中… 再敲 %d 下" % [b.name, int(bp.left)])

func on_place() -> void:
	if build_mode == null or state != "playing": return
	var bp = _aim_bp()
	if bp != null:
		_hit_bp(bp)
		return
	var b := _build_def(build_mode.id)
	if not build_candidate.get("valid", false):
		if build_candidate.has("pos") and build_candidate.get("afford", true) == false:
			ui.toast("材料不够：%s" % _cost_missing_text(b.cost))
		else:
			var kk: String = b.get("kind", "")
			var tip := "换个位置"
			if kk == "edge" or kk == "corner": tip = "把准星对准木筏地块"
			elif kk == "top": tip = "需要先在同一地块建墙或柱子"
			elif kk == "facility": tip = "对准木筏上空着的地块"
			ui.toast("这里不能建造：%s" % tip)
		return
	_place_blueprint(b, build_candidate)
	swing = 1.0

# ---------------------------------------------------------------- 石斧：拆除结构 / 砍树
func _built_entries() -> Array:
	var out: Array = []
	for k in tiles.keys():
		var t = tiles[k]
		for ek in t.edges.keys():
			out.append({"t": t, "slot": "edge:" + String(ek), "e": t.edges[ek]})
		for ck in t.corners.keys():
			out.append({"t": t, "slot": "corner:" + String(ck), "e": t.corners[ck]})
		if t.ceiling != null:
			out.append({"t": t, "slot": "ceiling", "e": t.ceiling})
		if t.structure != null and bool(t.structure.get("built", true)):
			out.append({"t": t, "slot": "structure", "e": t.structure})
	return out

func _aim_built():
	var best = null
	var best_d := 1.15
	var p1 := _aim_on_deck(6.5)
	if p1 != Vector3.INF:
		for en in _built_entries():
			if en.slot == "ceiling": continue
			var pos := _entry_world_pos(en.t, en.slot)
			if en.slot == "structure":
				if Vector2(p1.x - pos.x, p1.z - pos.z).length() < 1.05:
					best = en
					best_d = 0.0
					break
				continue
			var d := Vector2(p1.x - pos.x, p1.z - pos.z).length()
			if d < best_d:
				best_d = d
				best = en
	if best == null and pitch > 0.12:
		var p2 := _aim_on_plane(DECK_Y + TOP_H, 6.5)
		if p2 != Vector3.INF:
			for en in _built_entries():
				if en.slot != "ceiling": continue
				var t = en.t
				if absf(p2.x - t.x) < TILE * 0.5 and absf(p2.z - t.z) < TILE * 0.5:
					return en
	return best

func _refund(cost: Dictionary) -> void:
	for m in cost.keys():
		_give(m, int(cost[m]))

func _demolish_structure(t, refund := true) -> void:
	var st = t.structure
	if st == null: return
	var id: String = st.type
	if id == "storage" and st.get("items") is Dictionary:
		for it in st.items.keys():
			_give(it, int(st.items[it]))
		st.items.clear()
	if storage_tile == t:
		storage_tile = null
		if ui and ui.has_method("close_storage"): ui.close_storage()
	if st.node and is_instance_valid(st.node): st.node.queue_free()
	t.structure = null
	if refund:
		_refund(_build_def(id).cost)

func _axe_hit(en: Dictionary) -> void:
	var t = en.t
	if en.slot == "structure":
		var st = t.structure
		if st == null: return
		st["axe_hits"] = int(st.get("axe_hits", 3)) - 1
		if int(st.axe_hits) > 0:
			ui.toast("拆除中… 再砍 %d 下" % int(st.axe_hits))
			return
		var nm: String = G.ITEMS[st.type].name
		_demolish_structure(t, true)
		ui.toast("拆除了：%s，材料已返还" % nm)
		return
	var e = en.e
	e["axe_hits"] = int(e.get("axe_hits", 3)) - 1
	if int(e.axe_hits) > 0:
		ui.toast("拆除中… 再砍 %d 下" % int(e.axe_hits))
		return
	var b := _build_def(e.id)
	if e.get("node") and is_instance_valid(e.node): e.node.queue_free()
	if en.slot.begins_with("edge:"):
		t.edges.erase(en.slot.substr(5))
	elif en.slot.begins_with("corner:"):
		t.corners.erase(en.slot.substr(7))
	elif en.slot == "ceiling":
		t.ceiling = null
	_refund(b.cost)
	ui.toast("拆除了：%s，材料已返还" % b.name)

func _aim_tree():
	var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
	var best = null
	var best_d := 3.6
	for tr in palms:
		if bool(tr.get("dead", false)): continue
		var n: Node3D = tr.node
		if not is_instance_valid(n) or not n.visible: continue
		var gp: Vector3 = n.global_position
		var v := Vector3(gp.x - ppos.x, 0.0, gp.z - ppos.z)
		var d := v.length()
		if d < best_d and d > 0.25 and v.normalized().dot(fwd) > 0.55:
			best_d = d
			best = tr
	return best

func _chop_tree(tr) -> void:
	tr["hits"] = int(tr.get("hits", 3)) - 1
	var n: Node3D = tr.node
	swing = 1.0
	if int(tr.hits) > 0:
		ui.toast("砍树中… 再砍 %d 下" % int(tr.hits))
		return
	tr["dead"] = true
	if n and is_instance_valid(n): n.visible = false
	_give("plank", 2)
	_give("palm_leaf", 2)
	var got := "木板 ×2 · 棕榈叶 ×2"
	if rng.randf() < 0.6:
		_give("coconut", 1)
		got += " · 椰子 ×1"
	ui.toast("砍倒棕榈树：%s" % got)

# ---------------------------------------------------------------- 储物箱 / 种植盆 互动
func _near_door():
	var best = null
	var best_d := 2.6
	var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
	for k in tiles.keys():
		var t = tiles[k]
		for ek in t.edges.keys():
			var e = t.edges[ek]
			if e.id != "door_wood": continue
			var pos := _entry_world_pos(t, "edge:" + String(ek))
			var to := Vector3(pos.x - ppos.x, 0.0, pos.z - ppos.z)
			var d := to.length()
			if d < best_d and (d < 1.5 or to.normalized().dot(fwd) > 0.25):
				best_d = d
				best = {"t": t, "ek": String(ek), "e": e}
	return best

func _toggle_door(dr) -> void:
	var e = dr.e
	e["door_open"] = not bool(e.get("door_open", false))
	var n = e.node
	if n and is_instance_valid(n):
		var pl = n.get_node_or_null("DoorPivotL")
		var pr = n.get_node_or_null("DoorPivotR")
		if bool(e.door_open):
			if pl: pl.rotation.y = 1.35
			if pr: pr.rotation.y = -1.35
			ui.toast("打开了木门")
		else:
			if pl: pl.rotation.y = 0.0
			if pr: pr.rotation.y = 0.0
			ui.toast("关上了木门")

func _open_storage(t) -> void:
	storage_tile = t
	_refresh_cropplot_lids()
	ui.open_storage(t)

func close_storage() -> void:
	storage_tile = null
	_refresh_cropplot_lids()

func storage_put(t, item: String) -> bool:
	if t == null or t.structure == null or t.structure.type != "storage": return false
	if int(inv.get(item, 0)) <= 0: return false
	var items: Dictionary = t.structure.items
	if not items.has(item) and items.size() >= 8:
		ui.toast("储物箱满了（8 格）")
		return false
	inv[item] = int(inv[item]) - 1
	if int(inv[item]) <= 0: inv.erase(item)
	items[item] = int(items.get(item, 0)) + 1
	return true

func storage_take(t, item: String) -> bool:
	if t == null or t.structure == null or t.structure.type != "storage": return false
	var items: Dictionary = t.structure.items
	if int(items.get(item, 0)) <= 0: return false
	items[item] = int(items[item]) - 1
	if int(items[item]) <= 0: items.erase(item)
	inv[item] = int(inv.get(item, 0)) + 1
	return true

func _interact_crop(t) -> void:
	var st = t.structure
	if st == null or st.type != "cropplot": return
	if String(st.plant) == "":
		var pick := ""
		for pid in G.PLANTABLE:
			if int(inv.get(pid, 0)) > 0:
				pick = pid
				break
		if pick == "":
			ui.toast("背包里没有可种的作物（土豆/甜菜/西瓜/菠萝/草莓）")
			return
		inv[pick] = int(inv[pick]) - 1
		if int(inv[pick]) <= 0: inv.erase(pick)
		st.plant = pick
		st.g = 0.05
		_refresh_crop_visual(st)
		ui.toast("种下了：%s" % G.ITEMS[pick].name)
	elif float(st.g) >= 1.0:
		var n := 2 + (1 if rng.randf() < 0.5 else 0)
		_give(String(st.plant), n)
		ui.toast("收获了：%s ×%d" % [G.ITEMS[st.plant].name, n])
		st.plant = ""
		st.g = 0.0
		_refresh_crop_visual(st)
	else:
		ui.toast("%s 还在生长（%d%%）" % [G.ITEMS[st.plant].name, int(float(st.g) * 100.0)])

func _sync_ui() -> void:
	if ui == null: return
	ui.set_bars(stats.water, stats.food, stats.health)
	ui.refresh_hotbar(self)
	if state == "playing" and not ui.any_overlay():
		var pr := ""
		if build_mode != null:
			pr = "左键：对准蓝图敲击施工 / 对准空位放蓝图 · R 旋转屋顶 · 右键取消"
		elif tool == "hammer":
			if build_sheet_open:
				pr = ""
			else:
				pr = "点击「使用」重新打开建造菜单"
		elif tool == "hook":
			pr = "对准海面上的漂浮物，点击「抛钩」" if target_debris != null and hook_fly == null else ""
			if hook_fly != null: pr = ""
		elif tool == "rod":
			if rod_bite: pr = "有鱼咬钩了！点击「使用」收竿"
			elif rod_state == "cast": pr = "等待鱼儿上钩……"
			else: pr = "点击「使用」抛竿钓鱼"
		elif tool == "spear":
			pr = "鲨鱼靠近时点击「使用」刺它" if shark_state != "none" else ""
		elif tool == "axe":
			pr = "对准建好的结构或岛上的棕榈树，点击「使用」挥斧头"
		if _in_water() and build_mode == null:
			pr = "游泳中：游向木筏或小岛边缘即可爬上去"
		elif steer_mode:
			pr = "A/D 或摇杆左右 转向 · E 离开船舵"
		elif build_mode == null and tool != "hammer":
			var nt := _near_nav()
			var drp = _near_door()
			if nt != "":
				var nav_names := {"sail": ("收起船帆" if sail_open else "升起船帆"), "wheel": "掌舵", "anchor": ("起锚" if anchor_down else "抛锚")}
				pr = "E  " + String(nav_names[nt])
			elif drp != null:
				pr = "E  " + ("关上木门" if bool(drp.e.get("door_open", false)) else "打开木门")
			elif _aim_island_plant() != null:
				pr = "E  采摘：%s" % G.ITEMS[String(_aim_island_plant().loot)].name
			elif target_struct != null:
				var nm: String = String({"purifier": "使用净水器", "grill": "使用烤架", "net": "收取收集网", "storage": "打开储物箱", "cropplot": ("收获作物" if float(target_struct.structure.get("g", 0.0)) >= 1.0 else ("种下作物" if String(target_struct.structure.get("plant", "")) == "" else "查看生长"))}.get(target_struct.structure.type, "互动"))
				pr = "E  " + nm
		ui.set_prompt(pr)
		# 航海信息条
		var dirs := ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"]
		var cy := cos(raft_yaw); var sy := sin(raft_yaw)
		var wl := Vector2(WIND_DIR.x * cy - WIND_DIR.y * sy, WIND_DIR.x * sy + WIND_DIR.y * cy)
		var wb: int = posmod(int(round(atan2(wl.x, -wl.y) / (PI / 4.0))), 8)
		var nav_txt := "洋流 %s  ·  航速 %.1f m/s" % [dirs[wb], raft_vel.length()]
		var bi := -1
		var bd := 1e9
		for i in islands.size():
			var dd: float = (islands[i].world - raft_pos).length()
			if dd < bd: bd = dd; bi = i
		if bi >= 0:
			var ip := _world_to_local(islands[bi].world)
			var ib: int = posmod(int(round(atan2(ip.x, -ip.y) / (PI / 4.0))), 8)
			nav_txt += "  ·  %s %dm %s" % [islands[bi].name, int(bd), dirs[ib]]
		if _in_water(): nav_txt += "  ·  游泳中"
		elif not _on_raft(ppos.x, ppos.z): nav_txt += "  ·  在岛上"
		elif anchor_down: nav_txt += "  ·  已抛锚"
		elif sail_open: nav_txt += "  ·  扬帆"
		ui.set_nav(nav_txt)
		# 建造菜单/放置条
		var show_sheet: bool = tool == "hammer" and build_mode == null and build_sheet_open
		var placing: bool = build_mode != null
		var flag: int = (1 if show_sheet else 0) + (2 if placing else 0)
		var sig: String = str(inv) + "|" + ui.sel_build + "|" + str(tiles.size()) + "|" + str(build_rot) + "|" + str(blueprints.size())
		if flag != _last_ui_sheet or sig != _last_ui_sig:
			_last_ui_sheet = flag
			_last_ui_sig = sig
			ui.set_build_ui(show_sheet, placing)
	else:
		if _last_ui_sheet != 0:
			_last_ui_sheet = 0
			_last_ui_sig = ""
			ui.set_build_ui(false, false)
		if ui.has_method("set_nav"):
			ui.set_nav("")

func _die() -> void:
	state = "dead"
	ui.set_prompt("")
	ui.open_dead()

# ============================================================ 存档
func save_game() -> void:
	if state != "playing" and state != "paused": return
	var tarr: Array = []
	for k in tiles.keys():
		var t = tiles[k]
		var d := {"gx": t.gx, "gz": t.gz, "bites": t.bites, "type": "", "data": null, "edges": {}, "corners": {}, "ceiling": null}
		if t.structure != null:
			var st = t.structure
			d.type = st.type
			match st.type:
				"purifier": d.data = {"fuel": st.fuel, "progress": st.progress, "ready": st.ready}
				"grill":
					var sl: Array = []
					for s in st.slots: sl.append({"item": s.item, "t": s.t})
					d.data = {"fuel": st.fuel, "slots": sl}
				"net": d.data = {"stored": st.stored, "timer": st.timer}
				"storage": d.data = {"items": st.items.duplicate()}
				"cropplot": d.data = {"plant": st.plant, "g": st.g}
		for ek in t.edges.keys():
			d.edges[ek] = {"id": t.edges[ek].id, "open": bool(t.edges[ek].get("door_open", false)), "hits": int(t.edges[ek].get("axe_hits", 3))}
		for ck in t.corners.keys():
			d.corners[ck] = {"id": t.corners[ck].id, "hits": int(t.corners[ck].get("axe_hits", 3))}
		if t.ceiling != null:
			d.ceiling = {"id": t.ceiling.id, "hits": int(t.ceiling.get("axe_hits", 3)), "rot": t.ceiling.node.rotation.y if t.ceiling.get("node") else 0.0}
		tarr.append(d)
	var data := {
		"v": 5, "inv": inv, "tools": tools, "tool": tool, "stats": stats,
		"tod": tod, "day": day, "pos": [ppos.x, ppos.z], "yaw": yaw, "pitch": pitch,
		"tiles": tarr,
		"raft_pos": [raft_pos.x, raft_pos.y], "raft_yaw": raft_yaw,
		"sail_open": sail_open, "anchor_down": anchor_down,
		"attack_t": shark_attack_t,
	}
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(data))
		f.close()

func _load_tile_pieces(t, td: Dictionary) -> void:
	var edges: Dictionary = td.get("edges", {})
	for ek in edges.keys():
		var e: Dictionary = edges[ek]
		var el: Array = _edge_local(String(ek))
		var node := Models.make_piece(String(e.id))
		if node == null: continue
		t.node.add_child(node)
		node.position = el[0]
		node.rotation.y = float(el[1])
		var entry := {"id": String(e.id), "node": node, "hits": int(e.get("hits", 3)), "door_open": bool(e.get("open", false))}
		if bool(entry.door_open) and String(entry.id) == "door_wood":
			var pl = node.get_node_or_null("DoorPivotL")
			var pr = node.get_node_or_null("DoorPivotR")
			if pl: pl.rotation.y = 1.35
			if pr: pr.rotation.y = -1.35
		t.edges[String(ek)] = entry
	var corners: Dictionary = td.get("corners", {})
	for ck in corners.keys():
		var ce: Dictionary = corners[ck]
		var node2 := Models.make_piece(String(ce.id))
		if node2 == null: continue
		t.node.add_child(node2)
		node2.position = _corner_local(String(ck))
		t.corners[String(ck)] = {"id": String(ce.id), "node": node2, "hits": int(ce.get("hits", 3))}
	if td.get("ceiling") != null:
		var ci: Dictionary = td.ceiling
		var node3 := Models.make_piece(String(ci.id))
		if node3 != null:
			t.node.add_child(node3)
			node3.position = Vector3(0.0, TOP_H, 0.0)
			node3.rotation.y = float(ci.get("rot", 0.0))
			t.ceiling = {"id": String(ci.id), "node": node3, "hits": int(ci.get("hits", 3))}

func load_game() -> bool:
	if not FileAccess.file_exists(SAVE_PATH): return false
	var f := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if f == null: return false
	var txt := f.get_as_text()
	f.close()
	var parsed = JSON.parse_string(txt)
	if typeof(parsed) != TYPE_DICTIONARY: return false
	var d: Dictionary = parsed
	var ver := int(d.get("v", 0))
	if ver != 4 and ver != 5: return false
	init_raft()
	# 清理旧结构已由 init_raft 完成；重建地块与设施
	for td in d.get("tiles", []):
		var t := add_tile(int(td.gx), int(td.gz), int(td.get("bites", 0)))
		if String(td.get("type", "")) != "":
			place_structure(t, td.type, td.get("data"))
		if ver >= 5:
			_load_tile_pieces(t, td)
	inv = {}
	for k in d.get("inv", {}).keys():
		inv[k] = int(d.inv[k])
	tools = {"rod": bool(d.get("tools", {}).get("rod", false)), "spear": bool(d.get("tools", {}).get("spear", false)), "axe": bool(d.get("tools", {}).get("axe", false))}
	tool = "hook"
	var st: Dictionary = d.get("stats", {})
	stats = {"water": float(st.get("water", 100.0)), "food": float(st.get("food", 100.0)), "health": float(st.get("health", 100.0))}
	tod = float(d.get("tod", 8.5 / 24.0 * DAY_LEN))
	day = int(d.get("day", 1))
	var p: Array = d.get("pos", [0.0, 0.6])
	ppos = Vector3(float(p[0]), DECK_Y + EYE_H, float(p[1]))
	yaw = float(d.get("yaw", 0.0))
	pitch = float(d.get("pitch", -0.08))
	var rp: Array = d.get("raft_pos", [0.0, 0.0])
	raft_pos = Vector2(float(rp[0]), float(rp[1]))
	raft_yaw = float(d.get("raft_yaw", 0.0))
	raft_vel = Vector2.ZERO
	sail_open = bool(d.get("sail_open", false))
	anchor_down = bool(d.get("anchor_down", false))
	steer_mode = false
	_teleport_raft(raft_pos, raft_yaw)
	_debris_yaw = raft_yaw
	_refresh_nav_visual()
	shark_state = "none"
	shark_node.visible = false
	shark_attack_t = float(d.get("attack_t", 26.0))
	build_mode = null
	_clear_ghost()
	rod_state = "idle"
	rod_line.visible = false
	populate_debris()
	_setup_hand()
	_update_sun(0.0)
	return true

# ============================================================ 自测（--selftest）
func _wait_physics(n: int) -> void:
	for i in n: await get_tree().physics_frame

func _run_selftest() -> void:
	await get_tree().process_frame
	start_new_game()
	await get_tree().process_frame
	var fails: Array = []
	# 1) 初始状态
	if tiles.size() != 4: fails.append("initial tiles %d" % tiles.size())
	if inv.get("plank", 0) != 3: fails.append("initial plank")
	# 2) 采集打捞
	inv["plank"] = 20; inv["palm_leaf"] = 20; inv["plastic"] = 20; inv["scrap"] = 10; inv["stone"] = 10
	on_craft("rope")
	on_craft("rope")
	if inv.get("rope", 0) != 2: fails.append("craft rope")
	on_craft("rod")
	if not tools.rod: fails.append("craft rod")
	on_craft("spear")
	if not tools.spear: fails.append("craft spear")
	# 3) 建筑
	var t0 = tiles[tkey(0, 0)]
	place_structure(t0, "purifier")
	inv["plank"] = 30
	on_interact_or_fuel(t0)
	if t0.structure.fuel <= 0.0: fails.append("purifier fuel")
	var t1 = tiles[tkey(1, 0)]
	place_structure(t1, "grill")
	inv["plank"] = 30
	on_interact_or_fuel(t1)
	inv["raw_fish"] = 2
	on_interact_or_fuel(t1)
	# 直接推进烹饪
	t1.structure.slots[0] = {"item": "raw_fish", "t": 1.0}
	t1.structure.slots[0].item = G.COOK_MAP["raw_fish"]
	on_interact_or_fuel(t1)
	if inv.get("cooked_fish", 0) < 1: fails.append("grill cook")
	var t2 = tiles[tkey(0, 1)]
	place_structure(t2, "net")
	t2.structure.stored = 3
	t2.structure.timer = 999.0
	on_interact_or_fuel(t2)
	if inv.get("plank", 0) + inv.get("plastic", 0) + inv.get("palm_leaf", 0) <= 0: fails.append("net collect")
	# 4) 建造模式：放蓝图 → 敲击施工
	set_tool("hammer")
	yaw = 0.0; pitch = -1.0
	ppos = Vector3(0.0, DECK_Y + EYE_H, 1.0)
	inv["plank"] = 30; inv["plastic"] = 30; inv["rope"] = 12; inv["nail"] = 20; inv["stone"] = 10; inv["palm_leaf"] = 30; inv["scrap"] = 10; inv["vine_goo"] = 5
	on_build_select("foundation")
	_update_build(0.0)
	if not build_candidate.get("valid", false): fails.append("foundation candidate")
	var before := tiles.size()
	on_place()
	if blueprints.size() != 1: fails.append("place blueprint %d" % blueprints.size())
	var bfg = blueprints[0]
	var ngx: int = int(bfg.gx)
	var ngz: int = int(bfg.gz)
	while blueprints.size() > 0:
		_hit_bp(blueprints[0])
	if tiles.size() != before + 1: fails.append("place foundation %d->%d" % [before, tiles.size()])
	if int(inv.get("plank", 0)) != 28 or int(inv.get("plastic", 0)) != 28: fails.append("foundation cost plank=%d plastic=%d" % [int(inv.get("plank", 0)), int(inv.get("plastic", 0))])
	# 4.1) 墙 / 门 / 柱子 / 屋顶 / 储物箱 / 种植盆 / 石斧拆除
	var tn = tiles[tkey(ngx, ngz)]
	var tw = tiles[tkey(1, 1)]
	var el_s: Array = _edge_local("s")
	_place_blueprint(_build_def("wall_wood"), {"gx": 1, "gz": 1, "tile": tw, "kind": "edge", "slot": "s", "local": el_s[0], "pos": Vector3(tw.x + el_s[0].x, DECK_Y, tw.z + el_s[0].z), "rot": float(el_s[1])})
	for i in 6:
		if blueprints.size() > 0: _hit_bp(blueprints[0])
	if not tw.edges.has("s"): fails.append("wall built")
	if _edge_ok(tw.x, tw.z + 0.8, tw.x, tw.z + 1.2): fails.append("wall not blocking")
	var el_n: Array = _edge_local("n")
	_place_blueprint(_build_def("door_wood"), {"gx": 1, "gz": 1, "tile": tw, "kind": "edge", "slot": "n", "local": el_n[0], "pos": Vector3(tw.x + el_n[0].x, DECK_Y, tw.z + el_n[0].z), "rot": 0.0})
	for i in 8:
		if blueprints.size() > 0: _hit_bp(blueprints[0])
	if not tw.edges.has("n"): fails.append("door built")
	var dr := {"t": tw, "ek": "n", "e": tw.edges["n"]}
	_toggle_door(dr)
	if not bool(tw.edges["n"].door_open) or _edge_blocked(tw, "n"): fails.append("door open state")
	_toggle_door(dr)
	if bool(tw.edges["n"].door_open) or not _edge_blocked(tw, "n"): fails.append("door closed state")
	var cl_se: Vector3 = _corner_local("se")
	_place_blueprint(_build_def("pillar_wood"), {"gx": 1, "gz": 1, "tile": tw, "kind": "corner", "slot": "se", "local": cl_se, "pos": Vector3(tw.x + cl_se.x, DECK_Y, tw.z + cl_se.z), "rot": 0.0})
	for i in 5:
		if blueprints.size() > 0: _hit_bp(blueprints[0])
	if not tw.corners.has("se"): fails.append("pillar built")
	if _walkable(tw.x + cl_se.x, tw.z + cl_se.z): fails.append("pillar no collision")
	_place_blueprint(_build_def("roof_thatch"), {"gx": 1, "gz": 1, "tile": tw, "kind": "top", "slot": "ceiling", "local": Vector3(0.0, TOP_H, 0.0), "pos": Vector3(tw.x, DECK_Y + TOP_H, tw.z), "rot": 0.0})
	for i in 5:
		if blueprints.size() > 0: _hit_bp(blueprints[0])
	if tw.ceiling == null: fails.append("roof built")
	# 储物箱存取
	place_structure(tn, "storage")
	inv["stone"] = 2
	if not storage_put(tn, "stone") or int(tn.structure.items.get("stone", 0)) != 1: fails.append("storage put")
	if not storage_take(tn, "stone") or int(inv.get("stone", 0)) != 2: fails.append("storage take")
	# 拆除储物箱（材料返还）→ 种植盆
	var pl0: int = int(inv.get("plastic", 0))
	_demolish_structure(tn, true)
	if tn.structure != null: fails.append("demolish storage")
	if int(inv.get("plastic", 0)) != pl0 + 8: fails.append("demolish refund %d->%d" % [pl0, int(inv.get("plastic", 0))])
	place_structure(tn, "cropplot")
	inv["potato"] = 1
	_interact_crop(tn)
	if String(tn.structure.plant) != "potato": fails.append("crop plant")
	tn.structure.g = 1.0
	_interact_crop(tn)
	if int(inv.get("potato", 0)) < 2: fails.append("crop harvest %d" % int(inv.get("potato", 0)))
	# 石斧拆墙
	var en := {"t": tw, "slot": "edge:s", "e": tw.edges["s"]}
	for i in 4:
		if tw.edges.has("s"): _axe_hit(en)
	if tw.edges.has("s"): fails.append("axe demolish wall")
	cancel_build()
	# 5) 抛钩
	set_tool("hook")
	remove_debris_all()
	var dd := spawn_debris("plank", 0.0, -6.0)
	yaw = 0.0; pitch = 0.0
	_update_targets()
	if target_debris != dd: fails.append("hook target")
	var pl: int = int(inv.get("plank", 0))
	use_cd = 0.0
	on_use_pressed()
	for i in 80: _update_hook(0.03)
	await get_tree().process_frame
	if inv.get("plank", 0) <= pl: fails.append("hook loot")
	# 6) 钓鱼
	set_tool("rod")
	use_cd = 0.0
	on_use_pressed()
	if rod_state != "cast": fails.append("rod cast")
	rod_t = 0.0
	_update_rod(0.01)
	if not rod_bite: fails.append("rod bite")
	use_cd = 0.0
	on_use_pressed()
	if rod_state != "idle": fails.append("rod catch")
	# 7) 鲨鱼 + 矛
	shark_state = "none"
	shark_node.visible = true
	shark_pos = Vector3(ppos.x + 2.5, -0.3, ppos.z)
	shark_state = "bite"
	set_tool("spear")
	use_cd = 0.0; spear_cd = 0.0
	on_use_pressed()
	if shark_state != "flee": fails.append("spear hit")
	# 8) 吃/喝
	inv["fresh_water"] = 1; stats.water = 40.0
	on_use_item("fresh_water")
	if stats.water <= 40.0: fails.append("drink")
	# 9) 存档读档
	tiles[tkey(0, 0)].structure.ready = 2
	save_game()
	var cnt := tiles.size()
	inv["plank"] = 123
	if not load_game(): fails.append("load_game")
	if tiles.size() != cnt: fails.append("load tiles %d != %d" % [tiles.size(), cnt])
	if inv.get("plank", 0) == 123: fails.append("load inv")
	if tiles[tkey(0, 0)].structure == null or tiles[tkey(0, 0)].structure.type != "purifier": fails.append("load structure")
	if int(tiles[tkey(0, 0)].structure.ready) != 2: fails.append("load purifier ready")
	# 10) 航行（真实物理：RigidBody3D + 浮力 + 洋流 + 船帆 + 船舵 + 船锚 + 岛坡碰撞）
	_reset_world()
	await _wait_physics(110)
	if raft_pos.distance_to(Vector2.ZERO) < 0.2: fails.append("drift %s" % str(raft_pos))
	if absf(_raft_heave) > 0.6: fails.append("buoy heave %.2f" % _raft_heave)
	_reset_world()
	sail_open = true
	await _wait_physics(240)
	var sail_spd: float = raft_vel.length()
	if sail_spd < 1.2: fails.append("sail speed %.2f" % sail_spd)
	anchor_down = true
	await _wait_physics(200)
	if raft_vel.length() > 0.15: fails.append("anchor %s" % str(raft_vel))
	anchor_down = false; sail_open = false
	# 掌舵转向（物理力矩）
	steer_mode = true
	_test_steer = true
	_steer_in = Vector2(1, 0)
	var yaw0 := raft_yaw
	await _wait_physics(100)
	_steer_in = Vector2.ZERO
	_test_steer = false
	if absf(raft_yaw - yaw0) < 0.06: fails.append("steer yaw %.2f" % (raft_yaw - yaw0))
	steer_mode = false
	# 开船撞岛：真实碰撞体挡住木筏，不能穿进岛里
	_reset_world()
	anchor_down = false; sail_open = true
	var sc0: float = float(islands[0].scale)
	var k0: float = 7.0 * sc0
	_teleport_raft(islands[0].world + Vector2(0.0, 2.2 * k0), 0.0)
	await _wait_physics(320)
	var dcol: float = (raft_pos - islands[0].world).length()
	if dcol < 0.8 * k0: fails.append("island collision penetrated %.2f" % dcol)
	sail_open = false; anchor_down = true
	# 停在岛坡旁：从木筏边缘一步步走上沙滩（无按钮、无系统接管）
	_teleport_raft(islands[0].world + Vector2(0.0, 1.5 * k0), 0.0)
	await _wait_physics(30)
	anchor_down = true
	await _wait_physics(60)
	var ilp: Vector2 = _world_to_local(islands[0].world)
	var th0: float = Models.terr_h(int(islands[0].variant), 0.0, 0.0)
	if th0 < 0.5: fails.append("terrain height %.2f" % th0)
	if _island_ground(0, ilp.x, ilp.y) < 0.3: fails.append("terrain ground %.2f" % _island_ground(0, ilp.x, ilp.y))
	var zcur := 1.0
	var steps := 0
	while steps < 400 and zcur > ilp.y + 1.0:
		var nz: float = zcur - 0.05
		if _walkable(0.0, nz): zcur = nz
		else: break
		steps += 1
	if zcur > ilp.y + 1.0: fails.append("walk gap at z=%.2f" % zcur)
	var pk0 = null
	var before_cnt := {}
	for p in island_picks:
		if int(p.island) == 0 and not bool(p.dead):
			if pk0 == null: pk0 = p
			var lid0: String = String(p.loot)
			before_cnt[lid0] = int(inv.get(lid0, 0))
	if pk0 == null:
		fails.append("no island plant")
	else:
		var inode0: Node3D = islands[0].node
		var pc: Vector2 = ilp + Vector2(pk0.node.position.x, pk0.node.position.z) * inode0.scale.x
		var ddir: Vector2 = (pc - ilp).normalized()
		ppos = Vector3(pc.x - ddir.x * 1.5, DECK_Y + EYE_H, pc.y - ddir.y * 1.5)
		yaw = atan2(-ddir.x, -ddir.y)
		pitch = -0.4
		on_interact_pressed()
		var got_pk = null
		for p in island_picks:
			if int(p.island) == 0 and bool(p.dead): got_pk = p; break
		if got_pk == null:
			fails.append("island plant not harvested")
		else:
			var lid2: String = String(got_pk.loot)
			var gain: int = int(inv.get(lid2, 0)) - int(before_cnt.get(lid2, 0))
			if gain < 1: fails.append("island pick")
			if got_pk.node.visible: fails.append("island plant still visible")
			got_pk.timer = 0.005
			for _rf in 60:
				await get_tree().process_frame
				if not bool(got_pk.dead): break
			if bool(got_pk.dead): fails.append("island plant respawn")
			if got_pk.node and not got_pk.node.visible: fails.append("island plant hidden after respawn")
	# 玩家站在岛上时，木筏漂走玩家留在原地（世界坐标固定）
	anchor_down = false; sail_open = true
	var ppos_before_w: Vector2 = _local_to_world(Vector2(ppos.x, ppos.z))
	await _wait_physics(70)
	var ppos_after_w: Vector2 = _local_to_world(Vector2(ppos.x, ppos.z))
	if ppos_after_w.distance_to(ppos_before_w) > 0.6: fails.append("island player moved %.2f" % ppos_after_w.distance_to(ppos_before_w))
	ppos = Vector3(0.0, DECK_Y + EYE_H, 1.0)
	sail_open = false; anchor_down = true
	_reset_world()
	# 11) 下海游泳 + 爬回木筏
	_reset_world()
	anchor_down = true
	if not _walkable(0.0, 4.0): fails.append("swim off raft blocked")
	ppos = Vector3(0.0, DECK_Y + EYE_H, 4.0)
	if not _in_water(): fails.append("not in water")
	var gy_w: float = _ground_height(0.0, 4.0)
	if gy_w > 0.0: fails.append("water ground %.2f" % gy_w)
	if _walkable(0.0, 1.0) == false: fails.append("climb back blocked")
	ppos = Vector3(0.0, DECK_Y + EYE_H, 1.0)
	anchor_down = false
	print("SELFTEST ", "PASS" if fails.is_empty() else "FAIL " + str(fails))
	await get_tree().process_frame
	get_tree().quit(0 if fails.is_empty() else 1)

func on_interact_or_fuel(t) -> void:
	# 自测用：模拟站在设施前按互动（临时挪开航海部件，专测设施逻辑）
	var old := ppos
	var saved := []
	for n in [nav_sail, nav_wheel, nav_anchor]:
		if n: saved.append(n.position); n.position += Vector3(500, 0, 500)
	ppos = Vector3(t.x, DECK_Y + EYE_H, t.z + 1.5)
	yaw = atan2(-(t.x - ppos.x), -(t.z - ppos.z))
	on_interact_pressed()
	var si := 0
	for n in [nav_sail, nav_wheel, nav_anchor]:
		if n: n.position = saved[si]; si += 1
	ppos = old

func remove_debris_all() -> void:
	for d in debris:
		d.node.queue_free()
	debris.clear()


func _run_buildtest() -> void:
	await get_tree().process_frame
	start_new_game()
	for i in 4: await get_tree().process_frame
	inv = {"plank": 99, "rope": 99, "plastic": 99, "stone": 99, "scrap": 99}
	set_tool("hammer")
	ppos = Vector3(0.0, DECK_Y + EYE_H, 1.0)
	for b in G.BUILDS:
		# 瞄准空地块 (1,1) 即世界 (1,1)：从 (0,1) 斜向 45°
		yaw = -PI / 4.0
		pitch = -0.95
		on_build_select(b.id)
		_update_build(0.0)
		var ok: bool = build_candidate.get("valid", false)
		print("BT id=", b.id, " valid=", ok, " cand=", build_candidate)
		if ok:
			on_place()
		cancel_build()
		print("BT after tiles=", tiles.size(), " tile11=", tiles[tkey(1,1)].structure != null)
		# 清理以免下次阻挡
		if tiles[tkey(1,1)].structure != null:
			var tt = tiles[tkey(1,1)]
			tt.structure.node.queue_free(); tt.structure = null
	# 验证按钮回调路径（模拟 UI 点击）
	on_build_select("purifier")
	print("BT ui select mode=", build_mode != null, " cand_valid=", build_candidate.get("valid", false))
	cancel_build()
	_reset_world()
	sail_open = true
	await _wait_physics(150)
	print("BT sail=", snappedf(raft_vel.length(), 0.01), " yaw=", snappedf(raft_yaw, 0.01), " heave=", snappedf(_raft_heave, 0.001), " pitch=", snappedf(_raft_pitch, 0.01), " roll=", snappedf(_raft_roll, 0.01))
	steer_mode = true; _test_steer = true; _steer_in = Vector2(1, 0)
	var y0 := raft_yaw
	await _wait_physics(90)
	print("BT steer dyaw=", snappedf(raft_yaw - y0, 0.01), " speed=", snappedf(raft_vel.length(), 0.01))
	steer_mode = false; _test_steer = false; _steer_in = Vector2.ZERO; sail_open = false
	# 验证转向时物资世界坐标不动
	raft_pos = Vector2(10.0, 20.0); raft_yaw = 0.0; _debris_yaw = 0.0
	remove_debris_all()
	var dd = spawn_debris("plank", 4.0, -7.0)
	var w0: Vector2 = _local_to_world(Vector2(dd.x, dd.z))
	raft_yaw = 0.5
	_update_debris(0.0)
	var w1: Vector2 = _local_to_world(Vector2(dd.x, dd.z))
	print("BT debris world drift=", (w1 - w0).length())
	get_tree().quit(0)

func _run_smoke() -> void:
	await get_tree().process_frame
	start_new_game()
	for i in 6: await get_tree().process_frame
	if hand_model:
		var gp: Vector3 = hand_model.get_global_transform().origin
		set_tool("hammer")
	for i in 4: await get_tree().process_frame
	open_craft()
	for i in 4: await get_tree().process_frame
	close_craft()
	print("SMOKE DONE")
	get_tree().quit(0)
