# 程序化 3D 模型构建器（贴图版）：木筏地基 / 净水器 / 烤架 / 收集网 / 漂浮物 / 鲨鱼 / 小岛 / 手持工具
extends RefCounted

const C_WOOD := Color(0.86, 0.78, 0.68)
const C_WOOD_DARK := Color(0.62, 0.5, 0.4)
const C_ROPE := Color(0.85, 0.74, 0.56)
const C_STONE := Color(0.72, 0.7, 0.68)
const C_METAL := Color(0.78, 0.8, 0.82)
const C_PLASTIC := Color(0.88, 0.92, 0.95)
const C_BLUE := Color(0.16, 0.46, 0.78)

static var _mats := {}
static var _tex_cache := {}

static func tex(tname: String) -> Texture2D:
	if _tex_cache.has(tname): return _tex_cache[tname]
	var p := "res://assets/tex/%s.png" % tname
	var t: Texture2D = null
	if ResourceLoader.exists(p): t = load(p)
	_tex_cache[tname] = t
	return t

# 贴图材质：alpha_mode 0=不透明 1=半透明混合 2=Alpha 裁剪
static func tmat(tname: String, tint := Color.WHITE, rough := 0.82, metal := 0.0, uv := Vector3(1, 1, 1), alpha_mode := 0, double_side := false, nscale := 1.0, emission := Color(0, 0, 0), emission_energy := 1.0) -> StandardMaterial3D:
	var key := "T|%s|%s|%.2f|%.2f|%s|%d|%s|%.2f|%s|%.2f" % [tname, tint.to_html(), rough, metal, str(uv), alpha_mode, str(double_side), nscale, emission.to_html(), emission_energy]
	if _mats.has(key): return _mats[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = tint
	var t := tex(tname)
	if t: m.albedo_texture = t
	m.roughness = rough
	m.metallic = metal
	var nt := tex(tname + "_normal")
	if nt:
		m.normal_enabled = true
		m.normal_texture = nt
		m.normal_scale = nscale
	m.uv1_scale = uv
	if alpha_mode == 1:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	elif alpha_mode == 2:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
		m.alpha_scissor_threshold = 0.4
	if double_side:
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if emission != Color(0, 0, 0):
		m.emission_enabled = true
		m.emission = emission
		m.emission_energy_multiplier = emission_energy
	if t:
		m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_mats[key] = m
	return m

static func mat(col: Color, rough := 0.82, metal := 0.0, emissive := Color(0, 0, 0), alpha := 1.0, double_side := false, emission_energy := 1.0) -> StandardMaterial3D:
	var key := "%s|%.2f|%.2f|%s|%.2f|%s|%.2f" % [col.to_html(), rough, metal, emissive.to_html(), alpha, str(double_side), emission_energy]
	if _mats.has(key):
		return _mats[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	m.metallic = metal
	if emissive != Color(0, 0, 0):
		m.emission_enabled = true
		m.emission = emissive
		m.emission_energy_multiplier = emission_energy
	if alpha < 1.0:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if double_side:
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_mats[key] = m
	return m

static func shade(c: Color, k: float) -> Color:
	return Color(clampf(c.r * k, 0, 1), clampf(c.g * k, 0, 1), clampf(c.b * k, 0, 1), c.a)

# 通用贴图材质快捷方式
static func M_WOOD(k := 1.0) -> StandardMaterial3D:
	return tmat("wood", Color(0.92 * k, 0.88 * k, 0.84 * k), 0.82)
static func M_WOODDK(k := 1.0) -> StandardMaterial3D:
	return tmat("wood_dark", Color(0.92 * k, 0.88 * k, 0.84 * k), 0.85)
static func M_WOODLT(k := 1.0) -> StandardMaterial3D:
	return tmat("wood_light", Color(0.95 * k, 0.92 * k, 0.88 * k), 0.8)
static func M_ROPE() -> StandardMaterial3D:
	return tmat("bark", Color(0.95, 0.82, 0.6), 0.92, 0.0, Vector3(2, 2, 2))
static func M_METAL() -> StandardMaterial3D:
	return tmat("metal", Color(0.34, 0.35, 0.37), 0.62, 0.22)
static func M_STONE(k := 1.0) -> StandardMaterial3D:
	return tmat("rock", Color(0.95 * k, 0.93 * k, 0.9 * k), 0.95)
static func M_SAND() -> StandardMaterial3D:
	return tmat("sand", Color(0.8, 0.73, 0.6), 0.96, 0.0, Vector3(4, 4, 4))
static func M_BARK() -> StandardMaterial3D:
	return tmat("bark", Color(0.9, 0.86, 0.8), 0.9, 0.0, Vector3(1, 2.2, 1))
static func M_LEAF() -> StandardMaterial3D:
	return tmat("leaf", Color(0.85, 0.92, 0.8), 0.85, 0.0, Vector3(1, 1, 1), 2, true)
static func M_NET() -> StandardMaterial3D:
	return tmat("net", Color(1, 1, 1), 0.95, 0.0, Vector3(2.2, 2.2, 1), 1, true)

static func box(parent: Node3D, size: Vector3, pos: Vector3, col: Color, rot := Vector3.ZERO, metal := 0.0, rough := 0.82, mo: StandardMaterial3D = null) -> MeshInstance3D:
	var m := BoxMesh.new()
	m.size = size
	m.material = mo if mo != null else mat(col, rough, metal)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

static func cyl(parent: Node3D, rt: float, rb: float, h: float, pos: Vector3, col: Color, rot := Vector3.ZERO, sides := 12, metal := 0.0, rough := 0.82, mo: StandardMaterial3D = null) -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = rt
	m.bottom_radius = rb
	m.height = h
	m.radial_segments = sides
	m.rings = 1
	m.material = mo if mo != null else mat(col, rough, metal)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

static func sph(parent: Node3D, r: float, pos: Vector3, col: Color, scl := Vector3.ONE, rough := 0.85, segs := 12, mo: StandardMaterial3D = null) -> MeshInstance3D:
	var m := SphereMesh.new()
	m.radius = r
	m.height = r * 2.0
	m.radial_segments = segs
	m.rings = maxi(4, segs / 2)
	m.material = mo if mo != null else mat(col, rough)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.scale = scl
	parent.add_child(mi)
	return mi

static func plane(parent: Node3D, size: Vector2, pos: Vector3, col: Color, rot := Vector3.ZERO, double_side := true, alpha := 1.0, mo: StandardMaterial3D = null) -> MeshInstance3D:
	var m := PlaneMesh.new()
	m.size = size
	m.material = mo if mo != null else mat(col, 0.9, 0.0, Color(0, 0, 0), alpha, double_side)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

static func torus(parent: Node3D, R: float, tube: float, pos: Vector3, rot := Vector3.ZERO, mo: StandardMaterial3D = null) -> MeshInstance3D:
	var m := TorusMesh.new()
	m.inner_radius = maxf(0.001, R - tube)
	m.outer_radius = R + tube
	m.rings = 16
	m.ring_segments = 8
	m.material = mo if mo != null else M_ROPE()
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

# ---------------------------------------------------------------- 木筏地基
static func make_tile(seed_v: int) -> Node3D:
	var g := Node3D.new()
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v * 7919 + 13
	var widths := [0.36, 0.33, 0.37, 0.32, 0.36]
	var gap := 0.045
	var total := 0.0
	for w in widths: total += w
	total += gap * 4.0
	var cursor := -total * 0.5
	var deck_tex_variants := [0.74, 0.8, 0.87]
	for i in 5:
		var w: float = widths[i]
		var x: float = cursor + w * 0.5
		cursor += w + gap
		var k: float = 0.9 + rng.randf() * 0.12
		var tint: float = deck_tex_variants[rng.randi() % 3] * k
		var dm := tmat("wood_deck", Color(tint, tint * 0.95, tint * 0.88), 0.78, 0.0, Vector3(1, 1, 1), 0, false, 1.25)
		box(g, Vector3(w, 0.088, 1.94), Vector3(x, -0.044, (i % 2) * 0.02 - 0.01), Color.WHITE, Vector3(0, (0.005 if i % 2 == 0 else -0.005), 0), 0.0, 0.82, dm)
	# 底板（让板缝呈深色阴影而不是透出水）
	box(g, Vector3(1.96, 0.03, 1.96), Vector3(0, -0.085, 0), Color(0.12, 0.09, 0.07), Vector3.ZERO, 0.0, 0.95)
	# 底部横梁
	for z in [-0.62, 0.0, 0.62]:
		box(g, Vector3(1.94, 0.14, 0.17), Vector3(0, -0.17, z), Color.WHITE, Vector3.ZERO, 0.0, 0.85, M_WOODDK(0.95))
	# 四角绑绳（木筏标志性的绳结与绳圈）
	var rope := M_ROPE()
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			cyl(g, 0.075, 0.085, 0.12, Vector3(sx * 0.86, -0.11, sz * 0.74), Color.WHITE, Vector3.ZERO, 10, 0.0, 0.9, rope)
			torus(g, 0.085, 0.024, Vector3(sx * 0.72, 0.012, sz * 0.74), Vector3(0.06 * sx, 0, 0.06 * sz), rope)
			torus(g, 0.06, 0.02, Vector3(sx * 0.72, 0.042, sz * 0.74), Vector3(0.06 * sx, 0.4, 0.06 * sz), rope)
	# 底部漂浮塑料桶
	for x in [-0.52, 0.52]:
		cyl(g, 0.26, 0.26, 0.66, Vector3(x, -0.44, 0), C_PLASTIC, Vector3.ZERO, 14, 0.0, 0.45)
		cyl(g, 0.27, 0.27, 0.07, Vector3(x, -0.47, 0), C_BLUE, Vector3.ZERO, 14, 0.0, 0.45)
	return g

# ---------------------------------------------------------------- 净水器
static func make_purifier() -> Node3D:
	var g := Node3D.new()
	var wood := M_WOOD()
	var wood_dk := M_WOODDK()
	var rope := M_ROPE()
	var metal := M_METAL()
	box(g, Vector3(0.98, 0.09, 0.84), Vector3(0, 0.075, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, wood_dk)
	box(g, Vector3(0.98, 0.075, 0.075), Vector3(0, 0.035, -0.33), Color.WHITE, Vector3.ZERO, 0, 0.82, wood_dk)
	box(g, Vector3(0.98, 0.075, 0.075), Vector3(0, 0.035, 0.33), Color.WHITE, Vector3.ZERO, 0, 0.82, wood_dk)
	box(g, Vector3(0.3, 0.026, 0.78), Vector3(-0.3, 0.132, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
	box(g, Vector3(0.3, 0.026, 0.78), Vector3(0.3, 0.132, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
	for sx in [-0.41, 0.41]:
		for sz in [-0.31, 0.31]:
			cyl(g, 0.036, 0.046, 1.02, Vector3(sx, 0.62, sz), Color.WHITE, Vector3.ZERO, 10, 0.0, 0.82, wood)
	for y in [1.13, 0.3]:
		var t: float = 0.075 if y > 1.0 else 0.055
		for z in [-0.31, 0.31]:
			box(g, Vector3(0.94, t, t), Vector3(0, y, z), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
		for x in [-0.41, 0.41]:
			box(g, Vector3(t, t, 0.68), Vector3(x, y, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
	box(g, Vector3(0.042, 0.92, 0.042), Vector3(0, 0.7, -0.31), Color.WHITE, Vector3(0, 0, 0.72), 0, 0.82, wood_dk)
	box(g, Vector3(0.042, 0.92, 0.042), Vector3(0, 0.7, -0.31), Color.WHITE, Vector3(0, 0, -0.72), 0, 0.82, wood_dk)
	for i in 3:
		box(g, Vector3(0.66, 0.03, 0.19), Vector3(0, 0.2, (i - 1) * 0.21), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
	# 关节绑绳
	for sx in [-0.41, 0.41]:
		for sz in [-0.31, 0.31]:
			for j in 2:
				cyl(g, 0.06, 0.06, 0.05, Vector3(sx, 1.09 - j * 0.045, sz), Color.WHITE, Vector3.ZERO, 10, 0.0, 0.9, rope)
	# 玻璃罐 + 内部水 + 箍环
	cyl(g, 0.26, 0.27, 0.62, Vector3(0, 0.47, 0), Color(0.5, 0.68, 0.78, 0.12), Vector3.ZERO, 18, 0.0, 0.55)
	cyl(g, 0.128, 0.128, 0.05, Vector3(0, 1.0, 0), Color.WHITE, Vector3.ZERO, 16, 0.75, 0.42, metal)
	var water := cyl(g, 0.225, 0.235, 0.6, Vector3(0, 0.45, 0), Color(0.3, 0.62, 0.74, 0.78), Vector3.ZERO, 16)
	water.name = "Water"
	water.scale = Vector3(1, 0.02, 1)
	# 漏斗（上宽下窄）+ 滤布 + 漏嘴
	cyl(g, 0.36, 0.14, 0.28, Vector3(0, 1.0, 0), Color(0.5, 0.56, 0.6), Vector3.ZERO, 20, 0.7, 0.4, metal)
	cyl(g, 0.37, 0.37, 0.035, Vector3(0, 1.14, 0), Color.WHITE, Vector3.ZERO, 20, 0.75, 0.4, metal)
	cyl(g, 0.2, 0.13, 0.06, Vector3(0, 1.0, 0), Color(0.56, 0.46, 0.31), Vector3.ZERO, 14)
	cyl(g, 0.04, 0.05, 0.16, Vector3(0, 0.9, 0), Color.WHITE, Vector3.ZERO, 10, 0.75, 0.4, metal)
	# 炉膛石块 + 木炉盖 + 炭火
	var rng := RandomNumberGenerator.new()
	rng.seed = 4127
	for i in 8:
		var a := float(i) / 8.0 * TAU
		var r := 0.06 + rng.randf() * 0.02
		sph(g, r, Vector3(cos(a) * 0.16, 0.16, 0.38 + sin(a) * 0.1), Color.WHITE, Vector3(1.15, 0.85, 1.0), 0.95, 7, M_STONE(0.85 + rng.randf() * 0.3))
	box(g, Vector3(0.24, 0.03, 0.2), Vector3(0, 0.28, 0.38), Color.WHITE, Vector3(0, 0.04, 0), 0, 0.82, M_WOODLT())
	var ember := box(g, Vector3(0.14, 0.04, 0.05), Vector3(0, 0.17, 0.5), Color(1.0, 0.48, 0.16), Vector3.ZERO, 0.0, 1.0)
	ember.material_override = mat(Color(1.0, 0.5, 0.18), 1.0, 0.0, Color(1.0, 0.36, 0.08), 1.0, false, 2.2)
	ember.name = "Ember"
	ember.visible = false
	# 铜管 + 侧挂帆布 + 木桶
	cyl(g, 0.035, 0.035, 0.5, Vector3(-0.3, 0.5, 0.3), Color(0.72, 0.5, 0.28), Vector3(0, 0, 1.2), 8, 0.7, 0.4)
	plane(g, Vector2(0.34, 0.62), Vector3(-0.46, 0.74, 0.12), Color(0.74, 0.64, 0.48), Vector3(0, 0.3, 0))
	cyl(g, 0.11, 0.13, 0.3, Vector3(0.3, 0.21, 0.33), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.85, M_WOODDK())
	cyl(g, 0.12, 0.12, 0.03, Vector3(0.3, 0.37, 0.33), Color.WHITE, Vector3.ZERO, 12, 0.7, 0.4, metal)
	return g

# ---------------------------------------------------------------- 烤架
static func make_grill() -> Node3D:
	var g := Node3D.new()
	var wood := M_WOOD()
	var wood_dk := M_WOODDK()
	var rope := M_ROPE()
	var metal := M_METAL()
	var legs := [[-0.4, -0.28, 0.05, 0.05], [0.4, -0.28, -0.05, 0.05], [-0.4, 0.28, 0.05, -0.05], [0.4, 0.28, -0.05, -0.05]]
	for l in legs:
		cyl(g, 0.032, 0.046, 0.78, Vector3(l[0], 0.38, l[1]), Color.WHITE, Vector3(l[3], 0, l[2]), 9, 0.0, 0.82, wood)
	for y in [0.75, 0.22]:
		var t := 0.07 if y > 0.5 else 0.055
		for z in [-0.29, 0.29]:
			box(g, Vector3(0.92, t, t), Vector3(0, y, z), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
		for x in [-0.41, 0.41]:
			box(g, Vector3(t, t, 0.64), Vector3(x, y, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
	box(g, Vector3(0.042, 0.66, 0.042), Vector3(-0.41, 0.48, -0.28), Color.WHITE, Vector3(0.72, 0, 0), 0, 0.82, wood_dk)
	box(g, Vector3(0.042, 0.66, 0.042), Vector3(0.41, 0.48, 0.28), Color.WHITE, Vector3(-0.72, 0, 0), 0, 0.82, wood_dk)
	for sx in [-0.42, 0.42]:
		for sz in [-0.29, 0.29]:
			cyl(g, 0.056, 0.056, 0.075, Vector3(sx, 0.73, sz), Color.WHITE, Vector3.ZERO, 10, 0.0, 0.9, rope)
	# 右侧搁板
	box(g, Vector3(0.24, 0.032, 0.56), Vector3(0.57, 0.56, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, M_WOODLT())
	# 石灶两圈
	var rng := RandomNumberGenerator.new()
	rng.seed = 733
	for i in 9:
		var a := float(i) / 9.0 * TAU + 0.3
		sph(g, 0.08 + rng.randf() * 0.025, Vector3(cos(a) * 0.3, 0.1 + rng.randf() * 0.02, sin(a) * 0.24), Color.WHITE, Vector3(1.2, 0.8, 1.05), 0.95, 7, M_STONE(0.8 + rng.randf() * 0.3))
	for i in 6:
		var a := float(i) / 6.0 * TAU + 0.8
		sph(g, 0.055, Vector3(cos(a) * 0.21, 0.07, sin(a) * 0.16), Color.WHITE, Vector3(1.1, 0.8, 1.0), 0.95, 6, M_STONE(0.75 + rng.randf() * 0.2))
	# 炭火床
	box(g, Vector3(0.42, 0.05, 0.32), Vector3(0, 0.1, 0), Color(0.16, 0.13, 0.11), Vector3.ZERO, 0.0, 1.0)
	for i in 6:
		box(g, Vector3(0.055, 0.035, 0.045), Vector3(-0.15 + rng.randf() * 0.3, 0.14, -0.1 + rng.randf() * 0.2), Color(0.12, 0.1, 0.09), Vector3(rng.randf(), rng.randf() * 3, 0), 0.0, 1.0)
	var ember := box(g, Vector3(0.3, 0.02, 0.2), Vector3(0, 0.145, 0), Color(1.0, 0.45, 0.12), Vector3.ZERO, 0.0, 1.0)
	ember.material_override = mat(Color(1.0, 0.45, 0.15), 1.0, 0.0, Color(1.0, 0.34, 0.06), 1.0, false, 2.4)
	ember.name = "Ember"
	ember.visible = false
	# 炉框 + 烤网 + 提手
	box(g, Vector3(0.92, 0.09, 0.66), Vector3(0, 0.67, 0), Color(0.3, 0.32, 0.34), Vector3.ZERO, 0.75, 0.38, metal)
	for z in [-0.32, 0.32]:
		box(g, Vector3(0.95, 0.055, 0.07), Vector3(0, 0.765, z), Color.WHITE, Vector3.ZERO, 0.75, 0.38, metal)
	for x in [-0.46, 0.46]:
		box(g, Vector3(0.07, 0.055, 0.66), Vector3(x, 0.765, 0), Color.WHITE, Vector3.ZERO, 0.75, 0.38, metal)
	for i in 9:
		box(g, Vector3(0.018, 0.016, 0.6), Vector3(-0.4 + i * 0.1, 0.762, 0), Color.WHITE, Vector3.ZERO, 0.75, 0.38, metal)
	for i in 4:
		box(g, Vector3(0.84, 0.014, 0.016), Vector3(0, 0.75, -0.21 + i * 0.14), Color.WHITE, Vector3.ZERO, 0.75, 0.38, metal)
	cyl(g, 0.022, 0.022, 0.16, Vector3(0.56, 0.845, 0), Color.WHITE, Vector3(0, 0, PI * 0.5), 8, 0.0, 0.85, wood_dk)
	cyl(g, 0.018, 0.018, 0.1, Vector3(0.5, 0.8, 0), Color.WHITE, Vector3.ZERO, 8, 0.75, 0.38, metal)
	var slots := Node3D.new()
	slots.name = "Slots"
	g.add_child(slots)
	for i in 3:
		var s := Node3D.new()
		s.name = "Slot%d" % i
		s.position = Vector3(-0.26 + i * 0.26, 0.82, 0)
		slots.add_child(s)
	return g

# ---------------------------------------------------------------- 收集网
static func make_net() -> Node3D:
	var g := Node3D.new()
	var wood := M_WOOD()
	var rope := M_ROPE()
	for sx in [-0.64, 0.64]:
		cyl(g, 0.05, 0.06, 1.36, Vector3(sx, 0.68, -0.3), Color.WHITE, Vector3.ZERO, 10, 0.0, 0.82, wood)
		sph(g, 0.07, Vector3(sx, 1.38, -0.3), Color.WHITE, Vector3(1, 0.8, 1), 0.85, 8, M_WOODLT())
	for y in [1.26, 0.28]:
		box(g, Vector3(1.42, 0.075, 0.08), Vector3(0, y, -0.3), Color.WHITE, Vector3.ZERO, 0, 0.82, wood)
	for sx in [-0.64, 0.64]:
		box(g, Vector3(0.06, 0.06, 0.52), Vector3(sx, 0.78, -0.56), Color.WHITE, Vector3(0.6, 0, 0), 0, 0.82, M_WOODDK())
	box(g, Vector3(1.36, 0.05, 0.5), Vector3(0, 0.25, -0.3), Color.WHITE, Vector3.ZERO, 0, 0.82, M_WOODDK())
	# 绑绳 + 红浮标
	for sx in [-0.64, 0.64]:
		for j in 2:
			cyl(g, 0.07, 0.07, 0.05, Vector3(sx, 1.3 - j * 0.045, -0.3), Color.WHITE, Vector3.ZERO, 10, 0.0, 0.9, rope)
		sph(g, 0.07, Vector3(sx + sx * 0.08, 1.16, -0.18), Color(0.86, 0.32, 0.16), Vector3.ONE, 0.55, 10)
	# 三片网兜（透明绳网贴图）
	var net_mat := M_NET()
	var p1 := plane(g, Vector2(1.2, 1.0), Vector3(0, 0.74, -0.28), Color.WHITE, Vector3.ZERO, true, 1.0, net_mat)
	p1.rotation = Vector3(0.24, 0, 0)
	var p2 := plane(g, Vector2(1.2, 1.0), Vector3(0, 0.74, -0.34), Color.WHITE, Vector3.ZERO, true, 1.0, net_mat)
	p2.rotation = Vector3(-0.24, 0, 0)
	var p3 := plane(g, Vector2(1.1, 0.3), Vector3(0, 0.3, -0.3), Color.WHITE, Vector3.ZERO, true, 1.0, net_mat)
	var bundle := box(g, Vector3(0.6, 0.18, 0.3), Vector3(0.1, 0.2, -0.28), Color(0.55, 0.68, 0.86), Vector3(0, 0.2, 0.05))
	bundle.name = "Bundle"
	bundle.visible = false
	return g

# ---------------------------------------------------------------- 漂浮物
static func make_debris(type: String) -> Node3D:
	var g := Node3D.new()
	match type:
		"plank":
			box(g, Vector3(1.38, 0.075, 0.3), Vector3(0, 0.04, 0), Color.WHITE, Vector3(0, 0.1, 0), 0, 0.82, tmat("wood", Color(0.95, 0.9, 0.84), 0.82, 0.0, Vector3(2.2, 1, 1)))
			box(g, Vector3(1.02, 0.065, 0.25), Vector3(0.14, 0.12, 0.2), Color.WHITE, Vector3(0, -0.16, 0), 0, 0.82, tmat("wood_dark", Color(0.95, 0.9, 0.84), 0.85, 0.0, Vector3(1.8, 1, 1)))
			box(g, Vector3(0.9, 0.06, 0.2), Vector3(-0.1, 0.03, -0.2), Color.WHITE, Vector3(0, 0.08, 0), 0, 0.82, tmat("wood_light", Color(0.95, 0.9, 0.84), 0.82, 0.0, Vector3(1.8, 1, 1)))
		"plastic":
			cyl(g, 0.08, 0.085, 0.36, Vector3(-0.24, 0.09, 0.05), C_PLASTIC, Vector3(0, 0.4, 1.45), 12, 0.0, 0.35)
			cyl(g, 0.035, 0.035, 0.06, Vector3(-0.46, 0.1, 0.14), C_BLUE, Vector3(0, 0.4, 1.45), 10, 0.0, 0.4)
			cyl(g, 0.12, 0.13, 0.34, Vector3(0.14, 0.1, 0.06), C_PLASTIC, Vector3(0, 0, 1.9), 12, 0.0, 0.35)
			cyl(g, 0.05, 0.05, 0.05, Vector3(0.36, 0.13, -0.02), C_BLUE, Vector3(0, 0, 1.9), 10, 0.0, 0.4)
		"palm_leaf":
			for i in 4:
				var lm := M_LEAF()
				var lf := plane(g, Vector2(0.5, 1.35), Vector3((i - 1.5) * 0.12, 0.03 + i * 0.02, -0.25 + i * 0.14), Color.WHITE, Vector3(-PI * 0.5 + 0.06, 0.35 + (i - 1.5) * 0.22, 0), true, 1.0, lm)
				lf.name = "leafdebris"
			cyl(g, 0.02, 0.03, 1.2, Vector3(0, 0.05, 0), Color(0.42, 0.5, 0.22), Vector3(PI * 0.5, 0.2, 0), 6)
		"scrap":
			box(g, Vector3(0.6, 0.045, 0.4), Vector3(0, 0.06, 0), Color.WHITE, Vector3(0.08, 0.3, 0), 0.75, 0.45, tmat("metal", Color(0.8, 0.78, 0.74), 0.5, 0.7, Vector3(1.5, 1.5, 1.5)))
			box(g, Vector3(0.3, 0.04, 0.2), Vector3(0.1, 0.11, 0.1), Color.WHITE, Vector3(0, 0.6, 0.3), 0.75, 0.45, tmat("metal", Color(0.72, 0.68, 0.62), 0.55, 0.7))
			cyl(g, 0.055, 0.055, 0.7, Vector3(0.08, 0.1, 0.06), Color.WHITE, Vector3(PI * 0.5, 0.5, 0), 9, 0.75, 0.45, tmat("metal", Color(0.76, 0.74, 0.7), 0.5, 0.7))
		"barrel":
			cyl(g, 0.4, 0.42, 0.82, Vector3(0, 0.22, 0), Color.WHITE, Vector3.ZERO, 18, 0.0, 0.55, tmat("barrel", Color.WHITE, 0.55))
			cyl(g, 0.35, 0.35, 0.05, Vector3(0, 0.65, 0), C_PLASTIC, Vector3.ZERO, 18, 0.0, 0.4)
			cyl(g, 0.425, 0.425, 0.05, Vector3(0, 0.36, 0), Color(0.3, 0.32, 0.34), Vector3.ZERO, 18, 0.4, 0.5)
			cyl(g, 0.435, 0.435, 0.05, Vector3(0, 0.14, 0), Color.WHITE, Vector3.ZERO, 18, 0.0, 0.9, M_ROPE())
		"crate":
			box(g, Vector3(0.74, 0.54, 0.74), Vector3(0, 0.18, 0), Color.WHITE, Vector3.ZERO, 0.0, 0.78, tmat("crate", Color.WHITE, 0.82, 0.0, Vector3(1, 1, 1)))
			box(g, Vector3(0.8, 0.1, 0.08), Vector3(0, 0.42, -0.36), Color.WHITE, Vector3.ZERO, 0, 0.82, M_WOODDK())
			box(g, Vector3(0.8, 0.1, 0.08), Vector3(0, 0.42, 0.36), Color.WHITE, Vector3.ZERO, 0, 0.82, M_WOODDK())
			box(g, Vector3(0.08, 0.62, 0.8), Vector3(-0.22, 0.18, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, M_WOOD())
			box(g, Vector3(0.08, 0.62, 0.8), Vector3(0.22, 0.18, 0), Color.WHITE, Vector3.ZERO, 0, 0.82, M_WOOD())
	return g

# ---------------------------------------------------------------- 鲨鱼
static func make_shark() -> Node3D:
	var g := Node3D.new()
	var skin := tmat("rock", Color(0.55, 0.62, 0.68), 0.5, 0.0, Vector3(1.2, 1.2, 2.6), 0, false, 0.8)
	var grey := Color(0.4, 0.45, 0.5)
	var light := Color(0.78, 0.8, 0.8)
	sph(g, 0.5, Vector3(0, 0, 0), grey, Vector3(1.0, 0.85, 3.0), 0.6, 16, skin)
	sph(g, 0.42, Vector3(0, -0.12, 0.15), light, Vector3(0.95, 0.6, 2.2), 0.75, 12)
	box(g, Vector3(0.08, 0.55, 0.5), Vector3(0, 0.55, -0.1), grey, Vector3(0.5, 0, 0), 0, 0.5, skin)
	box(g, Vector3(0.08, 0.9, 0.55), Vector3(0, 0.15, -1.75), grey, Vector3(0.35, 0, 0), 0, 0.5, skin)
	box(g, Vector3(0.08, 0.4, 0.35), Vector3(0, -0.2, -1.7), grey, Vector3(-0.5, 0, 0), 0, 0.5, skin)
	for sx in [-1, 1]:
		box(g, Vector3(0.75, 0.06, 0.36), Vector3(sx * 0.55, -0.15, 0.35), grey, Vector3(0, sx * 0.5, sx * -0.3), 0, 0.5, skin)
	box(g, Vector3(0.34, 0.1, 0.2), Vector3(0, -0.2, 1.28), Color(0.62, 0.16, 0.16))
	for i in 5:
		box(g, Vector3(0.03, 0.07, 0.03), Vector3(-0.12 + i * 0.06, -0.14, 1.34), Color(0.95, 0.95, 0.92))
	return g

# ---------------------------------------------------------------- 岛屿
static func make_island(seed_v := 5, lod := 0) -> Node3D:
	var g := Node3D.new()
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v
	cyl(g, 5.0, 7.0, 1.4, Vector3(0, -0.35, 0), Color.WHITE, Vector3.ZERO, 30, 0.0, 0.96, M_SAND())
	cyl(g, 3.4, 5.0, 0.5, Vector3(0, 0.42, 0), Color.WHITE, Vector3.ZERO, 28, 0.0, 0.96, tmat("sand", Color(0.93, 0.87, 0.76), 0.96, 0.0, Vector3(2.4, 2.4, 2.4)))
	cyl(g, 2.2, 3.4, 0.35, Vector3(0, 0.72, 0), Color.WHITE, Vector3.ZERO, 26, 0.0, 0.96, tmat("ground", Color(0.84, 0.9, 0.68), 0.95, 0.0, Vector3(2.2, 2.2, 2.2)))
	# 棕榈树（lod 0 = 近处完整，lod 1 = 远处轻量）
	var palm_pos := [Vector3(-1.3, 0, -0.8), Vector3(0.9, 0, -1.4), Vector3(1.6, 0, 0.6), Vector3(-0.4, 0, 1.2)]
	var bark := M_BARK()
	var leafmat := M_LEAF()
	var n_palm: int = 4 if lod == 0 else 2
	var n_seg: int = 5 if lod == 0 else 3
	var n_main: int = 7 if lod == 0 else 5
	var n_sec: int = 5 if lod == 0 else 3
	for pi in n_palm:
		var base: Vector3 = palm_pos[pi]
		var h := 3.4 + rng.randf() * 1.0
		var lean := Vector3((rng.randf() - 0.5) * 0.24, 0, (rng.randf() - 0.5) * 0.24)
		for i in n_seg:
			var t := float(i) / float(n_seg)
			var c := base + Vector3(lean.x * h * t * t, 0.88 + h * t, lean.z * h * t * t)
			cyl(g, 0.125 - t * 0.05, 0.16 - t * 0.05, h / float(n_seg) + 0.14, c, Color.WHITE, Vector3(lean.z * 0.5, 0, -lean.x * 0.5), 8, 0.0, 0.9, bark)
		var top := base + Vector3(lean.x * h, 0.88 + h, lean.z * h)
		# 椰果
		sph(g, 0.12, top + Vector3(0.1, -0.12, 0.08), Color(0.36, 0.25, 0.12), Vector3(1, 1.1, 1), 0.8, 6)
		# 棕榈叶：每片叶由一个绕树顶的轴 + 倾斜的叶片面组成，叶尖下垂
		for li in n_main:
			var a := float(li) / float(n_main) * TAU + rng.randf() * 0.3
			var pivot := Node3D.new()
			pivot.position = top
			pivot.rotation.y = a
			g.add_child(pivot)
			var droop := 0.55 + rng.randf() * 0.45
			var lf := plane(pivot, Vector2(0.62, 2.35), Vector3(0, 0.02, 1.02), Color.WHITE, Vector3(droop, 0, 0), true, 1.0, leafmat)
			lf.name = "leaf"
		for li in n_sec:
			var a := float(li) / float(n_sec) * TAU + 0.6 + rng.randf() * 0.3
			var pivot := Node3D.new()
			pivot.position = top
			pivot.rotation.y = a
			g.add_child(pivot)
			var droop := 0.4 + rng.randf() * 0.4
			var lf2 := plane(pivot, Vector2(0.5, 1.6), Vector3(0.0, 0.42, 0.52), Color.WHITE, Vector3(droop, 0, 0), true, 1.0, leafmat)
			lf2.name = "leaf"
	# 岩石 / 灌木
	var n_rock: int = 3 if lod == 0 else 1
	var n_bush: int = 3 if lod == 0 else 0
	for i in n_rock:
		var a := rng.randf() * TAU
		var r := 2.6 + rng.randf() * 2.0
		sph(g, 0.35 + rng.randf() * 0.35, Vector3(cos(a) * r, 0.45, sin(a) * r), Color.WHITE, Vector3(1.2, 0.8, 1.0), 0.95, 7, M_STONE(0.8 + rng.randf() * 0.3))
	for i in n_bush:
		var a := rng.randf() * TAU
		var r := 1.2 + rng.randf() * 1.6
		sph(g, 0.35, Vector3(cos(a) * r, 1.0, sin(a) * r), Color.WHITE, Vector3(1.1, 0.7, 1.1), 0.9, 7, tmat("ground", Color(0.5, 0.72, 0.4), 0.92, 0.0, Vector3(1.6, 1.6, 1.6)))
	return g

# ---------------------------------------------------------------- 第一人称手持工具
static func make_hand_tool(tool: String) -> Node3D:
	var g := Node3D.new()
	var wood := M_WOODLT()
	var wood_dk := M_WOODDK()
	var rope := M_ROPE()
	var metal := M_METAL()
	match tool:
		"hook":
			cyl(g, 0.03, 0.032, 0.95, Vector3(0, 0.1, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.8, wood)
			cyl(g, 0.055, 0.055, 0.08, Vector3(0, 0.42, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
			cyl(g, 0.053, 0.053, 0.055, Vector3(0, 0.5, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
			cyl(g, 0.022, 0.022, 0.34, Vector3(0, 0.62, 0), Color.WHITE, Vector3(0, 0, 1.2), 10, 0.8, 0.38, metal)
			box(g, Vector3(0.05, 0.34, 0.05), Vector3(-0.16, 0.78, 0), Color.WHITE, Vector3(0, 0, -0.5), 0.8, 0.38, metal)
			box(g, Vector3(0.22, 0.05, 0.05), Vector3(-0.28, 0.68, 0), Color.WHITE, Vector3(0, 0, 0.4), 0.8, 0.38, metal)
			cyl(g, 0.0, 0.035, 0.12, Vector3(-0.34, 0.6, 0), Color.WHITE, Vector3(0, 0, 2.8), 8, 0.8, 0.38, metal)
		"rod":
			cyl(g, 0.014, 0.024, 1.5, Vector3(0, 0.4, 0), Color.WHITE, Vector3.ZERO, 9, 0.0, 0.8, wood)
			cyl(g, 0.035, 0.035, 0.12, Vector3(0, -0.1, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
			cyl(g, 0.012, 0.012, 0.1, Vector3(0, 0.3, 0), Color.WHITE, Vector3.ZERO, 8, 0.0, 0.9, rope)
			cyl(g, 0.045, 0.045, 0.05, Vector3(0.06, 0.05, 0), Color.WHITE, Vector3(PI * 0.5, 0, 0), 10, 0.75, 0.38, metal)
			cyl(g, 0.05, 0.05, 0.04, Vector3(0.06, 0.02, 0), Color.WHITE, Vector3(PI * 0.5, 0, 0), 10, 0.75, 0.38, metal)
			cyl(g, 0.035, 0.035, 0.03, Vector3(0.06, 0.0, 0), Color.WHITE, Vector3(PI * 0.5, 0, 0), 10, 0.6, 0.4, wood_dk)
		"spear":
			cyl(g, 0.022, 0.026, 1.6, Vector3(0, 0.4, 0), Color.WHITE, Vector3.ZERO, 9, 0.0, 0.8, wood)
			cyl(g, 0.03, 0.04, 0.2, Vector3(0, 1.28, 0), Color.WHITE, Vector3.ZERO, 8, 0.8, 0.38, metal)
			cyl(g, 0.0, 0.05, 0.16, Vector3(0, 1.44, 0), Color.WHITE, Vector3.ZERO, 8, 0.8, 0.35, metal)
			cyl(g, 0.04, 0.04, 0.12, Vector3(0, 1.12, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
		"hammer":
			cyl(g, 0.03, 0.035, 0.8, Vector3(0, 0.15, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.8, wood)
			box(g, Vector3(0.34, 0.16, 0.16), Vector3(0, 0.58, 0), Color.WHITE, Vector3(0, 0, 0.0), 0, 0.82, M_WOOD())
			box(g, Vector3(0.06, 0.19, 0.19), Vector3(-0.17, 0.58, 0), Color.WHITE, Vector3.ZERO, 0.8, 0.38, metal)
			box(g, Vector3(0.06, 0.19, 0.19), Vector3(0.17, 0.58, 0), Color.WHITE, Vector3.ZERO, 0.8, 0.38, metal)
			cyl(g, 0.05, 0.05, 0.1, Vector3(0, 0.0, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
	return g

# ---------------------------------------------------------------- 航海部件（船帆 / 船舵 / 船锚）
static func make_sail() -> Node3D:
	var g := Node3D.new()
	var wood := M_WOODDK()
	var wood_lt := M_WOODLT()
	var rope := M_ROPE()
	var metal := M_METAL()
	# 底座 + 桅杆（贴图木纹）
	box(g, Vector3(0.52, 0.08, 0.52), Vector3(0, 0.04, 0), Color.WHITE, Vector3.ZERO, 0.0, 0.85, M_WOOD())
	cyl(g, 0.055, 0.075, 3.3, Vector3(0, 1.68, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.82, wood_lt)
	cyl(g, 0.09, 0.09, 0.1, Vector3(0, 0.18, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
	cyl(g, 0.085, 0.085, 0.08, Vector3(0, 0.34, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
	# 横桁
	cyl(g, 0.04, 0.04, 1.9, Vector3(0, 2.95, 0.02), Color.WHITE, Vector3(0, 0, PI * 0.5), 10, 0.0, 0.82, wood)
	cyl(g, 0.04, 0.04, 1.5, Vector3(0, 1.35, 0.02), Color.WHITE, Vector3(0, 0, PI * 0.5), 10, 0.0, 0.82, wood)
	# 顶球与拉索
	sph(g, 0.09, Vector3(0, 3.38, 0), Color.WHITE, Vector3.ONE, 0.0, 12, wood_lt)
	cyl(g, 0.012, 0.012, 2.6, Vector3(0.5, 1.6, 0.42), Color(0.82, 0.76, 0.62), Vector3(0.55, 0, -0.35), 6, 0.0, 0.95)
	cyl(g, 0.012, 0.012, 2.6, Vector3(-0.5, 1.6, 0.42), Color(0.82, 0.76, 0.62), Vector3(0.55, 0, 0.35), 6, 0.0, 0.95)
	# 帆布（张开的帆）
	var cloth := Node3D.new()
	cloth.name = "Cloth"
	var cmat := mat(Color(0.93, 0.87, 0.72), 0.94, 0.0, Color(0, 0, 0), 1.0, true)
	box(cloth, Vector3(1.72, 1.5, 0.03), Vector3(0, 2.15, 0.1), Color(0.93, 0.87, 0.72), Vector3.ZERO, 0.0, 0.94, cmat)
	# 帆面横条纹与边缘补丁
	box(cloth, Vector3(1.74, 0.07, 0.045), Vector3(0, 2.78, 0.1), Color(0.72, 0.44, 0.3), Vector3.ZERO, 0.0, 0.92)
	box(cloth, Vector3(1.74, 0.07, 0.045), Vector3(0, 1.52, 0.1), Color(0.72, 0.44, 0.3), Vector3.ZERO, 0.0, 0.92)
	box(cloth, Vector3(0.36, 0.36, 0.05), Vector3(0.42, 2.15, 0.12), Color(0.82, 0.74, 0.58), Vector3(0.0, 0.0, 0.1), 0.0, 0.95)
	cloth.visible = false
	g.add_child(cloth)
	# 收起时的卷帆
	var roll := box(g, Vector3(1.7, 0.2, 0.14), Vector3(0, 2.95, 0.09), Color(0.9, 0.84, 0.7), Vector3.ZERO, 0.0, 0.94)
	roll.name = "Roll"
	return g

static func make_wheel() -> Node3D:
	var g := Node3D.new()
	var wood := M_WOODDK()
	var wood_lt := M_WOODLT()
	var rope := M_ROPE()
	var metal := M_METAL()
	# 立柱底座
	box(g, Vector3(0.42, 0.1, 0.42), Vector3(0, 0.05, 0), Color.WHITE, Vector3.ZERO, 0.0, 0.85, M_WOOD())
	box(g, Vector3(0.14, 0.85, 0.14), Vector3(0, 0.52, 0.0), Color.WHITE, Vector3.ZERO, 0.0, 0.85, wood_lt)
	cyl(g, 0.06, 0.06, 0.12, Vector3(0, 0.94, 0.0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
	# 舵轮（绕 z 轴旋转的轮盘）
	var wheel := Node3D.new()
	wheel.name = "Wheel"
	wheel.position = Vector3(0, 1.06, 0.12)
	wheel.scale = Vector3(0.82, 0.82, 0.82)
	var rim := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.27
	tm.outer_radius = 0.33
	tm.rings = 24
	tm.ring_segments = 10
	tm.material = wood
	rim.mesh = tm
	wheel.add_child(rim)
	for i in 4:
		box(wheel, Vector3(0.06, 0.62, 0.06), Vector3.ZERO, Color.WHITE, Vector3(0, 0, i * PI / 4.0), 0.0, 0.85, wood_lt)
	cyl(wheel, 0.09, 0.09, 0.12, Vector3.ZERO, Color.WHITE, Vector3(PI * 0.5, 0, 0), 12, 0.7, 0.4, metal)
	# 轮辐握把（小木柱头）
	for i in 8:
		var a: float = i * PI / 4.0
		cyl(wheel, 0.035, 0.035, 0.09, Vector3(cos(a) * 0.35, sin(a) * 0.35, 0), Color.WHITE, Vector3(PI * 0.5, 0, 0), 8, 0.0, 0.85, wood_lt)
	g.add_child(wheel)
	return g

static func make_anchor() -> Node3D:
	var g := Node3D.new()
	var wood := M_WOODDK()
	var rope := M_ROPE()
	var metal := M_METAL()
	# 固定底座（绑绳的木桩）
	box(g, Vector3(0.36, 0.12, 0.36), Vector3(0, 0.06, 0), Color.WHITE, Vector3.ZERO, 0.0, 0.85, M_WOOD())
	cyl(g, 0.075, 0.09, 0.55, Vector3(0, 0.32, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.85, wood)
	cyl(g, 0.095, 0.095, 0.09, Vector3(0, 0.5, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
	# 锚（可升降：抛锚时下沉入水，起锚时挂在桩侧）
	var anchor := Node3D.new()
	anchor.name = "Anchor"
	anchor.position = Vector3(0, 0.82, 0.16)
	anchor.rotation = Vector3(0.25, 0, 0)
	# 锚杆
	cyl(anchor, 0.035, 0.035, 0.78, Vector3(0, -0.2, 0), Color.WHITE, Vector3.ZERO, 10, 0.7, 0.42, metal)
	# 顶部吊环
	var ring := MeshInstance3D.new()
	var rm := TorusMesh.new()
	rm.inner_radius = 0.055
	rm.outer_radius = 0.085
	rm.rings = 14
	rm.ring_segments = 8
	rm.material = metal
	ring.mesh = rm
	ring.position = Vector3(0, 0.24, 0)
	anchor.add_child(ring)
	# 横杆
	box(anchor, Vector3(0.42, 0.05, 0.05), Vector3(0, 0.02, 0), Color.WHITE, Vector3.ZERO, 0.7, 0.42, metal)
	# 两侧弯爪
	box(anchor, Vector3(0.07, 0.34, 0.07), Vector3(-0.2, -0.46, 0), Color.WHITE, Vector3(0, 0, 0.55), 0.7, 0.42, metal)
	box(anchor, Vector3(0.07, 0.34, 0.07), Vector3(0.2, -0.46, 0), Color.WHITE, Vector3(0, 0, -0.55), 0.7, 0.42, metal)
	box(anchor, Vector3(0.16, 0.07, 0.06), Vector3(-0.33, -0.6, 0), Color.WHITE, Vector3(0, 0, -0.5), 0.7, 0.42, metal)
	box(anchor, Vector3(0.16, 0.07, 0.06), Vector3(0.33, -0.6, 0), Color.WHITE, Vector3(0, 0, 0.5), 0.7, 0.42, metal)
	g.add_child(anchor)
	# 锚绳
	cyl(g, 0.018, 0.018, 0.9, Vector3(0.02, 0.5, 0.08), Color(0.82, 0.76, 0.62), Vector3(0.2, 0, 0.05), 6, 0.0, 0.95)
	return g
