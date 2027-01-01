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

# ---------------------------------------------------------------- Raft 原版模型（data.zip 解出的 glTF 网格）
static var _raft_scenes := {}

static func raft_scene(sname: String) -> PackedScene:
	if _raft_scenes.has(sname): return _raft_scenes[sname]
	var p := "res://assets/raft/%s.gltf" % sname
	var ps: PackedScene = load(p) if ResourceLoader.exists(p) else null
	_raft_scenes[sname] = ps
	return ps

# 按 surface（= glTF primitive）覆盖材质，返回实例；加载失败返回 null
static func raft_model(sname: String, mats: Array = [], scl := 1.0) -> Node3D:
	var ps := raft_scene(sname)
	if ps == null: return null
	var n: Node3D = ps.instantiate() as Node3D
	if n == null: return null
	var mis: Array = n.find_children("*", "MeshInstance3D", true, false)
	if n is MeshInstance3D: mis.append(n)
	for mi in mis:
		var m: MeshInstance3D = mi
		if m.mesh == null: continue
		for si in m.mesh.get_surface_count():
			if si < mats.size() and mats[si] != null:
				m.set_surface_override_material(si, mats[si])
	if scl != 1.0: n.scale = Vector3.ONE * scl
	return n

static func M_TREELEAF(tint := Color(0.28, 0.5, 0.28)) -> StandardMaterial3D:
	return tmat("ground", tint, 0.88, 0.0, Vector3(2.2, 2.2, 1), 0, true, 1.2)

# Raft 原版 albedo 贴图材质（贴图从 data.zip 解出的 Texture2D 转 PNG，UV 与 glTF 网格一一对应）
static func M_RAFTTEX(tname: String, rough := 0.85, metal := 0.0, double_side := false, scissor := false, tint := Color.WHITE) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	var p := "res://assets/rafttex/%s.png" % tname
	if ResourceLoader.exists(p): m.albedo_texture = load(p)
	m.albedo_color = tint
	m.roughness = rough
	m.metallic = metal
	m.metallic_specular = 0.45
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if double_side: m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if scissor:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
		m.alpha_scissor_threshold = 0.5
	return m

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

# ---------------------------------------------------------------- 木筏地基（Raft 原版 Foundation 地块）
static func make_tile(seed_v: int) -> Node3D:
	var g := Node3D.new()
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v * 7919 + 13
	# Raft 原版地基（木板台面 + 木桶浮体，原网格 1.5m 见方 → ×4/3 正好 2m 一格，台面顶 y=0）
	var m := raft_model("foundation", [M_RAFTTEX("foundation", 0.86, 0.0)], 2.0 / 1.5)
	if m != null:
		m.rotation.y = float(rng.randi() % 4) * PI * 0.5
		g.add_child(m)
		return g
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

# ---------------------------------------------------------------- 净水器（Raft 原版 Purifier1.001）
static func make_purifier() -> Node3D:
	var g := Node3D.new()
	var m := raft_model("purifier1", [M_RAFTTEX("purifier1", 0.78, 0.05)], 0.85)
	if m != null:
		g.add_child(m)
	# 储水箱里的净水（Water 节点：scale.y 表示水量）
	var water := cyl(g, 0.085, 0.092, 0.20, Vector3(0.017, 0.03, 0.0), Color(0.28, 0.58, 0.72, 0.9), Vector3.ZERO, 14, 0.0, 0.25)
	water.name = "Water"
	water.scale = Vector3(1, 0.02, 1)
	water.set_meta("base_pos", Vector3(0.017, 0.03, 0.0))
	# 运行指示灯（Ember 节点）
	var ember := box(g, Vector3(0.055, 0.035, 0.055), Vector3(0.02, 0.322, 0.19), Color(1.0, 0.5, 0.18), Vector3.ZERO, 0.0, 1.0)
	ember.material_override = mat(Color(1.0, 0.5, 0.18), 1.0, 0.0, Color(1.0, 0.36, 0.08), 1.0, false, 2.2)
	ember.name = "Ember"
	ember.visible = false
	return g

# ---------------------------------------------------------------- 烤架（Raft 原版篝火烤架 campfire 1）
static func make_grill() -> Node3D:
	var g := Node3D.new()
	var m := raft_model("campfire", [M_RAFTTEX("campfire", 0.88, 0.0)], 1.0)
	if m != null:
		g.add_child(m)
	# 炭火发光（Ember 节点）
	var ember := box(g, Vector3(0.24, 0.03, 0.24), Vector3(0.03, 0.105, 0.0), Color(1.0, 0.45, 0.12), Vector3.ZERO, 0.0, 1.0)
	ember.material_override = mat(Color(1.0, 0.45, 0.15), 1.0, 0.0, Color(1.0, 0.34, 0.06), 1.0, false, 2.4)
	ember.name = "Ember"
	ember.visible = false
	# 上方烤网上的三个烹饪位
	var slots := Node3D.new()
	slots.name = "Slots"
	g.add_child(slots)
	for i in 3:
		var s := Node3D.new()
		s.name = "Slot%d" % i
		s.position = Vector3(0.02, 0.63, -0.21 + i * 0.21)
		slots.add_child(s)
	return g

# ---------------------------------------------------------------- 收集网
static func make_net() -> Node3D:
	var g := Node3D.new()
	# Raft 原版收集网（ItemNet：木框 + 网兜 + 红浮标）
	var nm := raft_model("net", [M_RAFTTEX("net", 0.82, 0.0, true)], 0.92)
	if nm != null:
		nm.position = Vector3(0.0, 1.08, -0.05)
		g.add_child(nm)
		var b0 := box(g, Vector3(0.42, 0.26, 0.3), Vector3(0.0, 0.36, -0.05), Color(0.62, 0.52, 0.36))
		b0.name = "Bundle"
		b0.visible = false
		return g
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
static func _raft_debris(type: String, g: Node3D) -> bool:
	match type:
		"plank":
			var n1 := raft_model("fl_plank", [M_RAFTTEX("fplank", 0.82, 0.0)], 0.68)
			if n1 == null: return false
			n1.position = Vector3(0, 0.09, 0); g.add_child(n1); return true
		"plastic":
			var n2 := raft_model("fplastic", [M_RAFTTEX("fjunk", 0.72, 0.0)], 1.1)
			if n2 == null: return false
			n2.position = Vector3(0, 0.08, 0); g.add_child(n2); return true
		"palm_leaf":
			var n3 := raft_model("fthatch", [M_RAFTTEX("fjunk", 0.85, 0.0, true)], 1.05)
			if n3 == null: return false
			n3.position = Vector3(0, 0.1, 0); g.add_child(n3); return true
		"scrap":
			var n4 := raft_model("fscrap", [M_RAFTTEX("fjunk", 0.55, 0.35)], 1.1)
			if n4 == null: return false
			n4.position = Vector3(0, 0.07, 0); g.add_child(n4); return true
		"barrel":
			var n5 := raft_model("fbarrel", [M_RAFTTEX("fjunk", 0.70, 0.0)], 0.95)
			if n5 == null: return false
			n5.position = Vector3(0, 0.14, 0); g.add_child(n5); return true
		"crate":
			var n6 := raft_model("fcrate", [M_RAFTTEX("fcrate", 0.84, 0.0)], 1.0)
			if n6 == null: return false
			n6.position = Vector3(0, 0.12, 0); g.add_child(n6); return true
	return false

static func make_debris(type: String) -> Node3D:
	var g := Node3D.new()
	if _raft_debris(type, g): return g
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

# ---------------------------------------------------------------- 鲨鱼（Raft 原版 SharkLow.001，已剔除脚下的木台面）
static func make_shark() -> Node3D:
	var g := Node3D.new()
	# 鼻尖朝 +z（与 main.gd 的 atan2(dir.x, dir.z) 朝向一致），背鳍露出水面
	var m := raft_model("shark", [M_RAFTTEX("shark", 0.50, 0.0)], 2.4)
	if m != null:
		m.position = Vector3(0.0, -1.28, -1.2)
		g.add_child(m)
	return g

# ---------------------------------------------------------------- 岛屿
# ---------------------------------------------------------------- 岛屿真实地形（Raft 原版 TerrainData 导出的高度图 + MicroSplat 烘焙贴图）
const TERR_N := 97
const TERR_EXT := 1.12
const TERR_HBIAS := 2.0
const TERR_HSPAN := 34.0
const TERR_R := [19.595, 28.71, 19.76, 19.11]   # 原版岛半径（米），网格坐标 = 原版米 / R（1.0 = 岛缘）
static var _terr_cache := {}

static func terr_data(variant: int) -> Dictionary:
	var v: int = clampi(variant, 0, TERR_R.size() - 1)
	if _terr_cache.has(v): return _terr_cache[v]
	var d := {"bytes": PackedByteArray(), "n": TERR_N}
	var p := "res://assets/rafttex/isl%d_hm.png" % v
	if ResourceLoader.exists(p):
		var tex = load(p)
		if tex != null:
			var img: Image = tex.get_image()
			if img != null:
				if img.is_compressed(): img.decompress()
				if img.get_format() != Image.FORMAT_L8: img.convert(Image.FORMAT_L8)
				d = {"bytes": img.get_data(), "n": img.get_width()}
	_terr_cache[v] = d
	return d

# 岛本地归一化坐标 (nx, nz) ∈ [-1.12, 1.12]（1.0 = 原版岛半径）处的原版地形高度（原版米，海面 = 0）
static func terr_h(variant: int, nx: float, nz: float) -> float:
	if absf(nx) > TERR_EXT or absf(nz) > TERR_EXT: return -2.0
	var td := terr_data(variant)
	var n: int = int(td.n)
	var b: PackedByteArray = td.bytes
	if b.size() < n * n: return -2.0
	var fx: float = (nx / TERR_EXT * 0.5 + 0.5) * float(n - 1)
	var fz: float = (nz / TERR_EXT * 0.5 + 0.5) * float(n - 1)
	var x0: int = clampi(int(fx), 0, n - 1)
	var z0: int = clampi(int(fz), 0, n - 1)
	var x1: int = mini(x0 + 1, n - 1)
	var z1: int = mini(z0 + 1, n - 1)
	var tx: float = clampf(fx - float(x0), 0.0, 1.0)
	var tz: float = clampf(fz - float(z0), 0.0, 1.0)
	var h00: float = float(b[z0 * n + x0])
	var h10: float = float(b[z0 * n + x1])
	var h01: float = float(b[z1 * n + x0])
	var h11: float = float(b[z1 * n + x1])
	var hv: float = lerpf(lerpf(h00, h10, tx), lerpf(h01, h11, tx), tz)
	return hv / 255.0 * TERR_HSPAN - TERR_HBIAS

static func terr_slope(variant: int, nx: float, nz: float) -> float:
	var R: float = float(TERR_R[clampi(variant, 0, TERR_R.size() - 1)])
	var e := 0.014
	var dhx: float = (terr_h(variant, nx + e, nz) - terr_h(variant, nx - e, nz)) / (2.0 * e * R)
	var dhz: float = (terr_h(variant, nx, nz + e) - terr_h(variant, nx, nz - e)) / (2.0 * e * R)
	return sqrt(dhx * dhx + dhz * dhz)

# Raft 原版岛地表材质：splat 权重图 + 原版 4 张层贴图（三向投影）
static func M_TERRAIN(v: int) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://scripts/terrain.gdshader")
	m.set_shader_parameter("splat", load("res://assets/rafttex/isl%d_splat.png" % v))
	m.set_shader_parameter("tex_grass", load("res://assets/rafttex/terrlay_grass_basecolor.png"))
	m.set_shader_parameter("tex_dirt", load("res://assets/rafttex/terrlay_dirt_basecolor.png"))
	m.set_shader_parameter("tex_rock", load("res://assets/rafttex/terrlay_rock_stylized_basecolor_0.png"))
	m.set_shader_parameter("tex_sand", load("res://assets/rafttex/terrlay_clean_sand_basecolor.png"))
	m.set_shader_parameter("meters_per_unit", float(TERR_R[v]))
	return m

# 由原版高度图生成岛地形网格（归一化网格坐标，y = 原版米 / R）
static func terrain_mesh(variant: int, lod: int) -> ArrayMesh:
	var v: int = clampi(variant, 0, TERR_R.size() - 1)
	var src: int = TERR_N
	var n: int = 97 if lod == 0 else 49
	var step: int = int((src - 1) / (n - 1))
	var R: float = float(TERR_R[v])
	var verts := PackedVector3Array()
	var norms := PackedVector3Array()
	var uvs := PackedVector2Array()
	var idx := PackedInt32Array()
	verts.resize(n * n)
	norms.resize(n * n)
	uvs.resize(n * n)
	for j in n:
		for i in n:
			var nx: float = (float(i * step) / float(src - 1) * 2.0 - 1.0) * TERR_EXT
			var nz: float = (float(j * step) / float(src - 1) * 2.0 - 1.0) * TERR_EXT
			var h: float = terr_h(v, nx, nz)
			var k: int = j * n + i
			verts[k] = Vector3(nx, h / R, nz)
			uvs[k] = Vector2(float(i) / float(n - 1), float(j) / float(n - 1))
			var e: float = TERR_EXT * 2.0 / float(n - 1) * 0.6
			var dhx: float = (terr_h(v, nx + e, nz) - terr_h(v, nx - e, nz)) / (2.0 * e * R)
			var dhz: float = (terr_h(v, nx, nz + e) - terr_h(v, nx, nz - e)) / (2.0 * e * R)
			norms[k] = Vector3(-dhx, 1.0, -dhz).normalized()
	for j in n - 1:
		for i in n - 1:
			var a: int = j * n + i
			var b: int = j * n + i + 1
			var c: int = (j + 1) * n + i
			var d: int = (j + 1) * n + i + 1
			idx.append(a); idx.append(b); idx.append(c)
			idx.append(b); idx.append(d); idx.append(c)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_NORMAL] = norms
	arr[Mesh.ARRAY_TEX_UV] = uvs
	arr[Mesh.ARRAY_INDEX] = idx
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m

# 在岛本地归一化坐标里找一个满足高度/坡度/间距要求的落点，找不到返回 Vector2(999, 999)
static func _find_spot(v: int, px: float, pz: float, min_h: float, max_slope: float, taken: Array, min_sep: float) -> Vector2:
	var scales := [1.0, 0.93, 0.85, 0.75, 0.65, 0.55, 0.45, 0.36, 0.27, 0.18]
	var angs := [0.0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.45, -1.45, 1.9, -1.9, 2.4, -2.4, 2.9, -2.9, 3.14]
	for sc in scales:
		for ao in angs:
			var l: Vector2 = Vector2(px, pz).rotated(float(ao)) * float(sc)
			if l.length() > 0.96: continue
			if terr_h(v, l.x, l.y) < min_h: continue
			if terr_slope(v, l.x, l.y) > max_slope: continue
			var ok := true
			for t in taken:
				if l.distance_to(t) < min_sep:
					ok = false
					break
			if ok: return l
	return Vector2(999.0, 999.0)

# 从岛外沿给定方向往岛心扫，找最外侧的岸线落点（种椰子树）
static func _shore_spot(v: int, ang: float, min_h: float, max_h: float, taken: Array, min_sep: float) -> Vector2:
	var dirv := Vector2(cos(ang), sin(ang))
	for step in 26:
		var r: float = 1.04 - float(step) * 0.03
		var l: Vector2 = dirv * r
		var h: float = terr_h(v, l.x, l.y)
		if h < min_h or h > max_h: continue
		if terr_slope(v, l.x, l.y) > 2.2: continue
		var ok := true
		for t in taken:
			if l.distance_to(t) < min_sep:
				ok = false
				break
		if ok: return l
	return Vector2(999.0, 999.0)

static func make_island(seed_v := 5, lod := 0, variant := 0) -> Node3D:
	var g := Node3D.new()
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v
	var v: int = clampi(variant, 0, TERR_R.size() - 1)
	var R: float = float(TERR_R[v])
	var inv7 := 1.0 / 7.0
	# ---- 地形：Raft 原版 TerrainData 的 513² 高度图（Raft 小岛 Small#1/#5/#6/#7）导出网格 + MicroSplat 6 层地表（沙/草/土/岩石）烘焙贴图
	var tmi := MeshInstance3D.new()
	tmi.name = "Terrain"
	tmi.mesh = terrain_mesh(v, lod)
	tmi.material_override = M_TERRAIN(v)
	g.add_child(tmi)
	var taken: Array = []
	var yn := func(l: Vector2) -> float:
		return terr_h(v, l.x, l.y) / R
	# ---- 树：Raft 原版松树 / 白桦树各一棵（data.zip 的 PineTree_Small1 / BirchTree_Small1）
	var tnames: Array = []
	for ti in 2:
		tnames.append("pinetree" if (seed_v + ti) % 2 == 0 else "birchtree")
	for ti in 2:
		var is_pine: bool = String(tnames[ti]).begins_with("pine")
		var pref := Vector2(-0.14, -0.15) if ti == 0 else Vector2(0.14, -0.143)
		var l: Vector2 = _find_spot(v, pref.x, pref.y, 0.9, 1.25, taken, 0.16)
		if l.x > 500.0: continue
		var tname: String = String(tnames[ti]) + ("0" if lod == 0 else "1")
		var tk: float = ((0.6 if is_pine else 0.52) * (0.88 + rng.randf() * 0.22)) * inv7
		var tn := raft_model(tname, [M_BARK(), M_TREELEAF()], tk)
		if tn == null: continue
		tn.position = Vector3(l.x, float(yn.call(l)), l.y)
		tn.rotation.y = rng.randf() * TAU
		g.add_child(tn)
		taken.append(l)
	# ---- 金合欢（Raft 原版 AcaciaTree_Big1_LOD0 + AcaciaTree_Big1_Color）
	if lod == 0:
		var al: Vector2 = _find_spot(v, 0.03, -0.37, 0.6, 1.1, taken, 0.16)
		if al.x < 500.0:
			var ac := raft_model("mg_acacia", [M_RAFTTEX("acacia", 0.88, 0.0, true, true)], 0.34 * inv7)
			if ac != null:
				ac.position = Vector3(al.x, float(yn.call(al)), al.y)
				ac.rotation.y = rng.randf() * TAU
				g.add_child(ac)
				taken.append(al)
	# ---- 岩石：Raft 原版石块（SmallBoulder1 + 原版岩石贴图）
	var rock_pref := [[Vector2(-0.47, 0.286), 0.42], [Vector2(0.474, -0.157), 0.5], [Vector2(0.079, 0.436), 0.3]]
	var n_rock: int = 3 if lod == 0 else 1
	for i in n_rock:
		var pr: Array = rock_pref[i]
		var rl: Vector2 = _find_spot(v, pr[0].x, pr[0].y, 0.3, 3.0, taken, 0.14)
		if rl.x > 500.0: rl = _find_spot(v, pr[0].x, pr[0].y, 0.1, 5.0, [], 0.0)
		if rl.x > 500.0: continue
		var rk := raft_model("boulder", [M_RAFTTEX("boulder", 0.92)], float(pr[1]) * inv7)
		if rk == null: continue
		rk.position = Vector3(rl.x, float(yn.call(rl)) + 0.05 * inv7, rl.y)
		rk.rotation = Vector3((rng.randf() - 0.5) * 0.25, rng.randf() * TAU, (rng.randf() - 0.5) * 0.25)
		g.add_child(rk)
		taken.append(rl)
	# 大岩石：Raft 原版 BigBoulder1_Low
	if lod == 0:
		var bl: Vector2 = _find_spot(v, 0.364, 0.346, 0.4, 2.5, taken, 0.16)
		if bl.x < 500.0:
			var bb := raft_model("bigboulder", [M_RAFTTEX("boulder", 0.88)], 0.2 * inv7)
			if bb != null:
				bb.position = Vector3(bl.x, float(yn.call(bl)) + 0.04 * inv7, bl.y)
				bb.rotation.y = rng.randf() * TAU
				g.add_child(bb)
				taken.append(bl)
	# ---- 椰子树：Raft 原版 Palmtree4（原版棕榈叶贴图）种在沙滩岸线 + 树下椰子
	var palm_angs := [2.85, 0.366, -1.33, -2.62]
	var n_palm: int = 4 if lod == 0 else 2
	for pi in n_palm:
		var pa: float = float(palm_angs[pi]) + (rng.randf() - 0.5) * 0.5
		var pl: Vector2 = _shore_spot(v, pa, 0.25, 2.6, taken, 0.13)
		if pl.x > 500.0: pl = _shore_spot(v, pa + 0.7, 0.25, 3.0, [], 0.0)
		if pl.x > 500.0: continue
		var psc: float = ((0.58 + rng.randf() * 0.14) if lod == 0 else (0.52 + rng.randf() * 0.06)) * inv7
		var pm := raft_model("palmtree", [M_RAFTTEX("palm", 0.88, 0.0, true, true)], psc)
		if pm == null: continue
		pm.position = Vector3(pl.x, float(yn.call(pl)) - 0.015 * inv7, pl.y)
		pm.set_meta("palm", true)
		pm.rotation = Vector3((rng.randf() - 0.5) * 0.12, rng.randf() * TAU, (rng.randf() - 0.5) * 0.12)
		g.add_child(pm)
		taken.append(pl)
		if lod == 0:
			for ci in 2:
				var co := raft_model("coconut", [M_RAFTTEX("coconut", 0.82)], 1.1 * inv7)
				if co == null: break
				var ca := rng.randf() * TAU
				co.position = pm.position + Vector3(cos(ca) * 0.24 * inv7, 0.26 * inv7, sin(ca) * 0.24 * inv7)
				co.rotation.y = rng.randf() * TAU
				g.add_child(co)
	# ---- 可采摘的 Raft 原版岛植物：芒果树 / 香蕉丛 / 菠萝株 / 西瓜株 / 土豆株 / 甜菜根株
	#      meta "pick" = 采摘得到的物品 id，走上去对准按 E 即可采
	var crop_mat := M_RAFTTEX("crop", 0.88, 0.0, true, true)
	var veg_mat := M_RAFTTEX("veg", 0.88, 0.0, true, true)
	var banana_mat := M_RAFTTEX("bamboo", 0.9, 0.0, true, true)
	var picks := [
		["mg_pineapple", "pineapple", 0.95, Vector2(0.329, 0.079)],
		["mg_banana2", "banana", 0.5, Vector2(0.293, -0.221)],
		["mg_potato", "potato", 1.1, Vector2(-0.121, 0.007)],
		["mg_beetroot", "beet", 1.6, Vector2(0.121, 0.014)],
		["mg_watermelon", "watermelon", 0.95, Vector2(0.007, 0.164)],
		["mg_pineapple", "pineapple", 0.85, Vector2(-0.231, 0.214)],
		["mg_mango", "mango", 0.62, Vector2(-0.35, -0.121)],
		["mg_banana3", "banana", 0.5, Vector2(-0.193, -0.293)],
	]
	var n_pick: int = 8 if lod == 0 else 2
	for pi2 in n_pick:
		var pk: Array = picks[pi2]
		var pname: String = String(pk[0])
		var pf: Vector2 = pk[3]
		var pl2: Vector2 = _find_spot(v, pf.x, pf.y, 0.5, 1.15, taken, 0.105)
		if pl2.x > 500.0: pl2 = _find_spot(v, pf.x, pf.y, 0.3, 1.6, taken, 0.09)
		if pl2.x > 500.0: continue
		var pmat: StandardMaterial3D = crop_mat
		if pname == "mg_potato" or pname == "mg_beetroot": pmat = veg_mat
		elif pname.begins_with("mg_banana"): pmat = banana_mat
		var pn := raft_model(pname, [pmat], float(pk[2]) * inv7)
		if pn == null: continue
		pn.position = Vector3(pl2.x, float(yn.call(pl2)), pl2.y)
		pn.rotation.y = rng.randf() * TAU
		pn.set_meta("pick", String(pk[1]))
		g.add_child(pn)
		taken.append(pl2)
	# ---- 灌木：Raft 原版 SmallBush_1..4 网格 + 绿叶卡片材质（M_TREELEAF）
	if lod == 0:
		var bush_pref := [[Vector2(0.383, -0.071), 1.3, 1], [Vector2(-0.364, 0.264), 1.15, 2], [Vector2(-0.05, 0.4), 1.05, 3], [Vector2(0.264, 0.357), 1.2, 4]]
		for bi in bush_pref.size():
			var bp: Array = bush_pref[bi]
			var bl2: Vector2 = _find_spot(v, bp[0].x, bp[0].y, 0.4, 1.4, taken, 0.095)
			if bl2.x > 500.0: continue
			var bn := raft_model("mg_smallbush%d" % int(bp[2]), [M_TREELEAF(Color(0.42, 0.62, 0.34))], float(bp[1]) * inv7)
			if bn == null: continue
			bn.position = Vector3(bl2.x, float(yn.call(bl2)), bl2.y)
			bn.rotation.y = rng.randf() * TAU
			g.add_child(bn)
			taken.append(bl2)
	# ---- 岛上动物：Raft 原版鸡 / 山羊 / 羊驼
	if lod == 0:
		var animals := ["chicken", "goat", "llama"]
		var arng := RandomNumberGenerator.new()
		arng.seed = seed_v * 31 + 7
		var an_name: String = animals[arng.randi() % 3]
		var an_mats: Array = [mat(Color(0.86, 0.8, 0.7), 0.9)]
		if an_name == "goat":
			an_mats = [M_RAFTTEX("goat", 0.9)]
		elif an_name == "chicken":
			an_mats = [M_RAFTTEX("chicken", 0.85, 0.0, true)]
		var an := raft_model(an_name, an_mats, 1.0 * inv7)
		if an != null:
			var a2 := arng.randf() * TAU
			var anl: Vector2 = _find_spot(v, cos(a2) * 0.24, sin(a2) * 0.24, 0.45, 0.9, taken, 0.08)
			if anl.x < 500.0:
				an.position = Vector3(anl.x, float(yn.call(anl)), anl.y)
				an.rotation.y = arng.randf() * TAU
				g.add_child(an)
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
			# Raft 原版塑料钩爪（Hook_Scrap：木柄 + 绳 + 金属钩）
			var hm := raft_model("hook_raft", [M_RAFTTEX("hook", 0.50, 0.30)], 2.15)
			if hm != null:
				hm.position = Vector3(0.05, -0.32, 0.0)
				hm.rotation = Vector3(0.0, 0.0, 0.12)
				g.add_child(hm)
		"rod":
			cyl(g, 0.014, 0.024, 1.5, Vector3(0, 0.4, 0), Color.WHITE, Vector3.ZERO, 9, 0.0, 0.8, wood)
			cyl(g, 0.035, 0.035, 0.12, Vector3(0, -0.1, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
			cyl(g, 0.012, 0.012, 0.1, Vector3(0, 0.3, 0), Color.WHITE, Vector3.ZERO, 8, 0.0, 0.9, rope)
			cyl(g, 0.045, 0.045, 0.05, Vector3(0.06, 0.05, 0), Color.WHITE, Vector3(PI * 0.5, 0, 0), 10, 0.75, 0.38, metal)
			cyl(g, 0.05, 0.05, 0.04, Vector3(0.06, 0.02, 0), Color.WHITE, Vector3(PI * 0.5, 0, 0), 10, 0.75, 0.38, metal)
			cyl(g, 0.035, 0.035, 0.03, Vector3(0.06, 0.0, 0), Color.WHITE, Vector3(PI * 0.5, 0, 0), 10, 0.6, 0.4, wood_dk)
		"spear":
			# Raft 原版木矛（WoodSpear.L）
			var sm := raft_model("spear", [M_RAFTTEX("spear", 0.82, 0.0)], 1.0)
			if sm != null:
				sm.position = Vector3(0.0, 0.36, 0.0)
				g.add_child(sm)
		"hammer":
			# Raft 原版建筑锤（Tools_Hammer）
			var bm := raft_model("hammer", [M_RAFTTEX("hammer", 0.85, 0.0, false, false, Color(0.9, 0.76, 0.58))], 2.3)
			if bm != null:
				bm.position = Vector3(0.02, 0.06, 0.0)
				bm.rotation = Vector3(0.0, 0.0, -PI * 0.52)
				g.add_child(bm)
				return g
			cyl(g, 0.03, 0.035, 0.8, Vector3(0, 0.15, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.8, wood)
			box(g, Vector3(0.34, 0.16, 0.16), Vector3(0, 0.58, 0), Color.WHITE, Vector3(0, 0, 0.0), 0, 0.82, M_WOOD())
			box(g, Vector3(0.06, 0.19, 0.19), Vector3(-0.17, 0.58, 0), Color.WHITE, Vector3.ZERO, 0.8, 0.38, metal)
			box(g, Vector3(0.06, 0.19, 0.19), Vector3(0.17, 0.58, 0), Color.WHITE, Vector3.ZERO, 0.8, 0.38, metal)
			cyl(g, 0.05, 0.05, 0.1, Vector3(0, 0.0, 0), Color.WHITE, Vector3.ZERO, 12, 0.0, 0.9, rope)
	return g

# ---------------------------------------------------------------- 航海部件（船帆 / 船舵 / 船锚）
static func make_sail() -> Node3D:
	var g := Node3D.new()
	# Raft 原版帆（data.zip 解出的 Sail_Sail：桅杆/横桁/滑轮 + 曲面帆布，拆成两个 glTF）
	var frame := raft_model("sail_frame", [tmat("wood", Color(0.88, 0.8, 0.68), 0.86, 0.0, Vector3(1.5, 1.5, 1))], 0.5)
	if frame != null:
		g.add_child(frame)
	var cloth := raft_model("sail_cloth", [M_RAFTTEX("sail", 0.94, 0.0, true, true)], 0.5)
	if cloth != null:
		cloth.name = "Cloth"
		cloth.visible = false
		g.add_child(cloth)
	# 收起时的卷帆（帆布卷，细一圈、米黄色，别像白管子）
	var roll := cyl(g, 0.052, 0.052, 1.72, Vector3(0, 0.64, 0.11), Color(0.80, 0.72, 0.56), Vector3(0, 0, PI * 0.5), 12, 0.0, 0.94)
	roll.name = "Roll"
	return g

static func make_wheel() -> Node3D:
	var g := Node3D.new()
	# Raft 原版舵轮总成：舵轮支架（SteeringWheel_Stand）+ 可旋转舵轮（SteeringWheel）
	var wmat := M_RAFTTEX("wheel", 0.70, 0.25)
	var sc := 0.62
	var stand := raft_model("wheel_stand", [wmat], sc)
	if stand != null:
		stand.position = Vector3(0.125, 0.0, 0.232)
		g.add_child(stand)
	var pivot := Vector3(0.0, 0.127, -0.05)  # 舵轮轮缘圆心（网格局部坐标）
	var wheel := Node3D.new()
	wheel.name = "Wheel"
	wheel.position = Vector3(0.125 + pivot.x * sc, pivot.y * sc, 0.232 + pivot.z * sc)
	var wm := raft_model("wheel", [wmat], sc)
	if wm != null:
		wm.position = -pivot * sc
		wheel.add_child(wm)
	g.add_child(wheel)
	return g

static func make_anchor() -> Node3D:
	var g := Node3D.new()
	# Raft 原版锚架（anchor_Stand）+ 大锚（Anchor，可升降，挂在 Anchor 节点下）
	var amat := M_RAFTTEX("anchor", 0.58, 0.35)
	var stand := raft_model("anchor_stand", [amat], 0.30)
	if stand != null:
		g.add_child(stand)
	var anchor := Node3D.new()
	anchor.name = "Anchor"
	anchor.position = Vector3(0.03, 0.84, 0.05)
	anchor.rotation = Vector3(0.10, 0.0, 0.0)
	var am := raft_model("anchor", [amat], 0.42)
	if am != null:
		anchor.add_child(am)
	g.add_child(anchor)
	return g

# ---------------------------------------------------------------- 建筑结构件（Raft 原版 Block_* 网格）
# 坐标系：原点在构件底部中心，+X 为墙宽方向、-Z 为北；返回的根节点不做旋转，由调用方设 rotation.y / position
static func make_piece(id: String) -> Node3D:
	var g := Node3D.new()
	var ws := Vector3(4.0 / 3.0, 1.0, 1.0)   # Raft 网格宽 1.5m → 本作 2m 格
	match id:
		"wall_wood":
			var w := raft_model("bw_wall", [M_RAFTTEX("walls", 0.88)], 1.0)
			if w != null:
				w.scale = ws
				g.add_child(w)
		"wall_thatch":
			var t := raft_model("bw_wall_thatch", [M_RAFTTEX("walls", 0.9)], 1.0)
			if t != null:
				t.scale = ws
				g.add_child(t)
		"window_wood":
			var wi := raft_model("bw_window", [M_RAFTTEX("walls", 0.88)], 1.0)
			if wi != null:
				wi.scale = ws
				g.add_child(wi)
		"door_wood":
			var mat := M_RAFTTEX("walls", 0.88)
			var fr := raft_model("bw_door_frame", [mat], 1.0)
			if fr != null:
				fr.scale = ws
				g.add_child(fr)
			# 左右门扇：原点在合页处，mesh 向中间延伸 → 用 pivot 挂两侧合页
			var pl := Node3D.new()
			pl.name = "DoorPivotL"
			pl.position = Vector3(-0.67 * ws.x, 0.79, 0.03)
			g.add_child(pl)
			var dl := raft_model("bw_door_l", [M_RAFTTEX("walls", 0.9)], 1.0)
			if dl != null:
				dl.scale = ws
				dl.position = Vector3(0.67, 0.0, 0.0)
				pl.add_child(dl)
			var pr := Node3D.new()
			pr.name = "DoorPivotR"
			pr.position = Vector3(0.66 * ws.x, 0.79, 0.03)
			g.add_child(pr)
			var dr := raft_model("bw_door_r", [M_RAFTTEX("walls", 0.9)], 1.0)
			if dr != null:
				dr.scale = ws
				dr.position = Vector3(-0.66, 0.0, 0.0)
				pr.add_child(dr)
		"pillar_wood":
			var p := raft_model("bw_pillar", [M_RAFTTEX("stair", 0.86)], 1.0)
			if p != null:
				g.add_child(p)
		"floor":
			var f := raft_model("bw_floor", [M_RAFTTEX("floors", 0.86)], 1.0)
			if f != null:
				f.scale = Vector3(4.0 / 3.0, 1.0, 4.0 / 3.0)
				g.add_child(f)
		"roof_wood":
			var rw := raft_model("bw_roof_wood", [M_RAFTTEX("walls", 0.86)], 1.0)
			if rw != null:
				rw.scale = Vector3(4.0 / 3.0, 1.0, 4.0 / 3.0)
				rw.position = Vector3(0.0, 0.1, -0.725 * 4.0 / 3.0)
				g.add_child(rw)
		"roof_thatch":
			var rt := raft_model("bw_roof_thatch", [M_RAFTTEX("walls", 0.88)], 1.0)
			if rt != null:
				rt.scale = Vector3(4.0 / 3.0, 1.0, 4.0 / 3.0)
				rt.position = Vector3(0.0, 0.1, -0.72 * 4.0 / 3.0)
				g.add_child(rt)
		"storage":
			var sb := raft_model("bw_storage", [M_RAFTTEX("chest", 0.86)], 1.0)
			if sb != null:
				g.add_child(sb)
			var lid := raft_model("bw_storage_lid", [M_RAFTTEX("chest", 0.86)], 1.0)
			if lid != null:
				lid.name = "Lid"
				lid.position = Vector3(0.0, 0.53, 0.31)
				g.add_child(lid)
		"cropplot":
			var cp := raft_model("bw_cropplot", [M_RAFTTEX("crop", 0.88)], 1.0)
			if cp != null:
				g.add_child(cp)
			var sp := Node3D.new()
			sp.name = "Sprout"
			sp.position = Vector3(0.0, 0.58, 0.0)
			g.add_child(sp)
	return g
