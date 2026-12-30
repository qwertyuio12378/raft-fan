# 程序化 3D 模型构建器（木筏地基 / 净水器 / 烤架 / 收集网 / 漂浮物 / 鲨鱼 / 小岛 / 手持工具）
extends RefCounted

const C_WOOD := Color(0.7, 0.46, 0.26)
const C_WOOD_DARK := Color(0.52, 0.36, 0.22)
const C_ROPE := Color(0.66, 0.52, 0.32)
const C_STONE := Color(0.42, 0.4, 0.37)
const C_METAL := Color(0.62, 0.63, 0.64)
const C_PLASTIC := Color(0.86, 0.89, 0.91)
const C_BLUE := Color(0.16, 0.46, 0.78)

static var _mats := {}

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

static func box(parent: Node3D, size: Vector3, pos: Vector3, col: Color, rot := Vector3.ZERO, metal := 0.0, rough := 0.82) -> MeshInstance3D:
	var m := BoxMesh.new()
	m.size = size
	m.material = mat(col, rough, metal)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

static func cyl(parent: Node3D, rt: float, rb: float, h: float, pos: Vector3, col: Color, rot := Vector3.ZERO, sides := 12, metal := 0.0, rough := 0.82) -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = rt
	m.bottom_radius = rb
	m.height = h
	m.radial_segments = sides
	m.rings = 1
	m.material = mat(col, rough, metal)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

static func sph(parent: Node3D, r: float, pos: Vector3, col: Color, scl := Vector3.ONE, rough := 0.85, segs := 12) -> MeshInstance3D:
	var m := SphereMesh.new()
	m.radius = r
	m.height = r * 2.0
	m.radial_segments = segs
	m.rings = maxi(4, segs / 2)
	m.material = mat(col, rough)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.scale = scl
	parent.add_child(mi)
	return mi

static func plane(parent: Node3D, size: Vector2, pos: Vector3, col: Color, rot := Vector3.ZERO, double_side := true, alpha := 1.0) -> MeshInstance3D:
	var m := PlaneMesh.new()
	m.size = size
	m.material = mat(col, 0.9, 0.0, Color(0, 0, 0), alpha, double_side)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi

# ---------------------------------------------------------------- 木筏地基
static func make_tile(seed_v: int) -> Node3D:
	var g := Node3D.new()
	var widths := [0.36, 0.33, 0.37, 0.32, 0.36]
	var gap := 0.045
	var total := 0.0
	for w in widths: total += w
	total += gap * 4.0
	var cursor := -total * 0.5
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v * 7919 + 13
	for i in 5:
		var w: float = widths[i]
		var x: float = cursor + w * 0.5
		cursor += w + gap
		var k := 0.9 + rng.randf() * 0.2
		box(g, Vector3(w, 0.088, 1.94), Vector3(x, -0.044, (i % 2) * 0.02 - 0.01), shade(C_WOOD, k), Vector3(0, (0.004 if i % 2 == 0 else -0.004), 0))
		# 钉帽
		for pz in [-0.78, 0.78]:
			cyl(g, 0.02, 0.02, 0.012, Vector3(x, 0.004, pz), Color(0.24, 0.22, 0.2), Vector3.ZERO, 6)
	for z in [-0.56, 0.0, 0.56]:
		box(g, Vector3(1.92, 0.14, 0.18), Vector3(0, -0.17, z), C_WOOD_DARK)
	for x in [-0.52, 0.52]:
		cyl(g, 0.26, 0.26, 0.66, Vector3(x, -0.44, 0), Color(0.72, 0.78, 0.82), Vector3.ZERO, 14)
		cyl(g, 0.27, 0.27, 0.07, Vector3(x, -0.47, 0), C_BLUE, Vector3.ZERO, 14)
	return g

# ---------------------------------------------------------------- 净水器
static func make_purifier() -> Node3D:
	var g := Node3D.new()
	box(g, Vector3(0.98, 0.09, 0.84), Vector3(0, 0.075, 0), shade(C_WOOD, 0.86))
	box(g, Vector3(0.98, 0.075, 0.075), Vector3(0, 0.035, -0.33), C_WOOD_DARK)
	box(g, Vector3(0.98, 0.075, 0.075), Vector3(0, 0.035, 0.33), C_WOOD_DARK)
	box(g, Vector3(0.3, 0.026, 0.78), Vector3(-0.3, 0.132, 0), shade(C_WOOD, 1.0))
	box(g, Vector3(0.3, 0.026, 0.78), Vector3(0.3, 0.132, 0), shade(C_WOOD, 0.9))
	for sx in [-0.41, 0.41]:
		for sz in [-0.31, 0.31]:
			cyl(g, 0.036, 0.046, 1.02, Vector3(sx, 0.62, sz), shade(C_WOOD, 0.94), Vector3.ZERO, 10)
	for y in [1.13, 0.3]:
		var t: float = 0.075 if y > 1.0 else 0.055
		for z in [-0.31, 0.31]:
			box(g, Vector3(0.94, t, t), Vector3(0, y, z), shade(C_WOOD, 0.92))
		for x in [-0.41, 0.41]:
			box(g, Vector3(t, t, 0.68), Vector3(x, y, 0), shade(C_WOOD, 0.92))
	box(g, Vector3(0.042, 0.92, 0.042), Vector3(0, 0.7, -0.31), C_WOOD_DARK, Vector3(0, 0, 0.72))
	box(g, Vector3(0.042, 0.92, 0.042), Vector3(0, 0.7, -0.31), C_WOOD_DARK, Vector3(0, 0, -0.72))
	for i in 3:
		box(g, Vector3(0.66, 0.03, 0.19), Vector3(0, 0.2, (i - 1) * 0.21), shade(C_WOOD, 0.9))
	# 关节绑绳
	for sx in [-0.41, 0.41]:
		for sz in [-0.31, 0.31]:
			for j in 2:
				cyl(g, 0.06, 0.06, 0.05, Vector3(sx, 1.09 - j * 0.045, sz), C_ROPE, Vector3.ZERO, 10)
	# 玻璃罐 + 内部水 + 箍环
	cyl(g, 0.26, 0.27, 0.62, Vector3(0, 0.47, 0), Color(0.72, 0.86, 0.94, 0.36), Vector3.ZERO, 18)
	cyl(g, 0.128, 0.128, 0.05, Vector3(0, 1.0, 0), C_METAL, Vector3.ZERO, 16, 0.5)
	var water := cyl(g, 0.225, 0.235, 0.6, Vector3(0, 0.45, 0), Color(0.46, 0.72, 0.82, 0.8), Vector3.ZERO, 16)
	water.name = "Water"
	water.scale = Vector3(1, 0.02, 1)
	# 漏斗（上宽下窄）+ 滤布 + 漏嘴
	cyl(g, 0.36, 0.14, 0.28, Vector3(0, 1.0, 0), Color(0.42, 0.48, 0.52), Vector3.ZERO, 20, 0.45)
	cyl(g, 0.37, 0.37, 0.035, Vector3(0, 1.14, 0), C_METAL, Vector3.ZERO, 20, 0.5)
	cyl(g, 0.2, 0.13, 0.06, Vector3(0, 1.0, 0), Color(0.56, 0.46, 0.31), Vector3.ZERO, 14)
	cyl(g, 0.04, 0.05, 0.16, Vector3(0, 0.9, 0), C_METAL, Vector3.ZERO, 10, 0.5)
	# 炉膛石块 + 木炉盖 + 炭火
	var rng := RandomNumberGenerator.new()
	rng.seed = 4127
	for i in 8:
		var a := float(i) / 8.0 * TAU
		var r := 0.06 + rng.randf() * 0.02
		sph(g, r, Vector3(cos(a) * 0.16, 0.16, 0.38 + sin(a) * 0.1), shade(C_STONE, 0.85 + rng.randf() * 0.3), Vector3(1.15, 0.85, 1.0), 0.95, 7)
	box(g, Vector3(0.24, 0.03, 0.2), Vector3(0, 0.28, 0.38), shade(C_WOOD, 1.0), Vector3(0, 0.04, 0))
	var ember := box(g, Vector3(0.14, 0.04, 0.05), Vector3(0, 0.17, 0.5), Color(1.0, 0.48, 0.16), Vector3.ZERO, 0.0, 1.0)
	ember.material_override = mat(Color(1.0, 0.5, 0.18), 1.0, 0.0, Color(1.0, 0.36, 0.08), 1.0, false, 2.2)
	ember.name = "Ember"
	ember.visible = false
	# 铜管 + 侧挂帆布 + 木桶
	cyl(g, 0.035, 0.035, 0.5, Vector3(-0.3, 0.5, 0.3), Color(0.55, 0.42, 0.26), Vector3(0, 0, 1.2), 8, 0.45)
	plane(g, Vector2(0.34, 0.62), Vector3(-0.46, 0.74, 0.12), Color(0.62, 0.53, 0.38), Vector3(0, 0.3, 0))
	cyl(g, 0.11, 0.13, 0.3, Vector3(0.3, 0.21, 0.33), shade(C_WOOD, 0.85), Vector3.ZERO, 12)
	cyl(g, 0.12, 0.12, 0.03, Vector3(0.3, 0.37, 0.33), C_METAL, Vector3.ZERO, 12, 0.4)
	return g

# ---------------------------------------------------------------- 烤架
static func make_grill() -> Node3D:
	var g := Node3D.new()
	var legs := [[-0.4, -0.28, 0.05, 0.05], [0.4, -0.28, -0.05, 0.05], [-0.4, 0.28, 0.05, -0.05], [0.4, 0.28, -0.05, -0.05]]
	for l in legs:
		cyl(g, 0.032, 0.046, 0.78, Vector3(l[0], 0.38, l[1]), shade(C_WOOD, 0.9), Vector3(l[3], 0, l[2]), 9)
	for y in [0.75, 0.22]:
		var t := 0.07 if y > 0.5 else 0.055
		for z in [-0.29, 0.29]:
			box(g, Vector3(0.92, t, t), Vector3(0, y, z), shade(C_WOOD, 0.92))
		for x in [-0.41, 0.41]:
			box(g, Vector3(t, t, 0.64), Vector3(x, y, 0), shade(C_WOOD, 0.92))
	box(g, Vector3(0.042, 0.66, 0.042), Vector3(-0.41, 0.48, -0.28), C_WOOD_DARK, Vector3(0.72, 0, 0))
	box(g, Vector3(0.042, 0.66, 0.042), Vector3(0.41, 0.48, 0.28), C_WOOD_DARK, Vector3(-0.72, 0, 0))
	for sx in [-0.42, 0.42]:
		for sz in [-0.29, 0.29]:
			cyl(g, 0.056, 0.056, 0.075, Vector3(sx, 0.73, sz), C_ROPE, Vector3.ZERO, 10)
	# 右侧搁板
	box(g, Vector3(0.24, 0.032, 0.56), Vector3(0.57, 0.56, 0), shade(C_WOOD, 1.0))
	# 石灶两圈
	var rng := RandomNumberGenerator.new()
	rng.seed = 733
	for i in 9:
		var a := float(i) / 9.0 * TAU + 0.3
		sph(g, 0.08 + rng.randf() * 0.025, Vector3(cos(a) * 0.3, 0.1 + rng.randf() * 0.02, sin(a) * 0.24), shade(C_STONE, 0.8 + rng.randf() * 0.3), Vector3(1.2, 0.8, 1.05), 0.95, 7)
	for i in 6:
		var a := float(i) / 6.0 * TAU + 0.8
		sph(g, 0.055, Vector3(cos(a) * 0.21, 0.07, sin(a) * 0.16), shade(C_STONE, 0.75 + rng.randf() * 0.2), Vector3(1.1, 0.8, 1.0), 0.95, 6)
	# 炭火床（暗色炭块 + 发光余烬）
	var coal := box(g, Vector3(0.42, 0.05, 0.32), Vector3(0, 0.1, 0), Color(0.16, 0.13, 0.11), Vector3.ZERO, 0.0, 1.0)
	for i in 6:
		box(g, Vector3(0.055, 0.035, 0.045), Vector3(-0.15 + rng.randf() * 0.3, 0.14, -0.1 + rng.randf() * 0.2), Color(0.12, 0.1, 0.09), Vector3(rng.randf(), rng.randf() * 3, 0), 0.0, 1.0)
	var ember := box(g, Vector3(0.3, 0.02, 0.2), Vector3(0, 0.145, 0), Color(1.0, 0.45, 0.12), Vector3.ZERO, 0.0, 1.0)
	ember.material_override = mat(Color(1.0, 0.45, 0.15), 1.0, 0.0, Color(1.0, 0.34, 0.06), 1.0, false, 2.4)
	ember.name = "Ember"
	ember.visible = false
	# 炉框 + 烤网 + 提手
	box(g, Vector3(0.92, 0.09, 0.66), Vector3(0, 0.67, 0), Color(0.34, 0.36, 0.38), Vector3.ZERO, 0.45, 0.5)
	for z in [-0.32, 0.32]:
		box(g, Vector3(0.95, 0.055, 0.07), Vector3(0, 0.765, z), C_METAL, Vector3.ZERO, 0.5, 0.4)
	for x in [-0.46, 0.46]:
		box(g, Vector3(0.07, 0.055, 0.66), Vector3(x, 0.765, 0), C_METAL, Vector3.ZERO, 0.5, 0.4)
	for i in 9:
		box(g, Vector3(0.018, 0.016, 0.6), Vector3(-0.4 + i * 0.1, 0.762, 0), Color(0.7, 0.71, 0.72), Vector3.ZERO, 0.5, 0.4)
	for i in 4:
		box(g, Vector3(0.84, 0.014, 0.016), Vector3(0, 0.75, -0.21 + i * 0.14), Color(0.66, 0.68, 0.7), Vector3.ZERO, 0.5, 0.4)
	cyl(g, 0.022, 0.022, 0.16, Vector3(0.56, 0.845, 0), C_WOOD_DARK, Vector3(0, 0, PI * 0.5), 8)
	cyl(g, 0.018, 0.018, 0.1, Vector3(0.5, 0.8, 0), C_METAL, Vector3(0, 0, 0), 8, 0.5)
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
	for sx in [-0.64, 0.64]:
		cyl(g, 0.05, 0.06, 1.36, Vector3(sx, 0.68, -0.3), shade(C_WOOD, 0.92), Vector3.ZERO, 10)
		sph(g, 0.07, Vector3(sx, 1.38, -0.3), shade(C_WOOD, 1.0), Vector3(1, 0.8, 1), 0.85, 8)
	for y in [1.26, 0.28]:
		box(g, Vector3(1.42, 0.075, 0.08), Vector3(0, y, -0.3), shade(C_WOOD, 0.9))
	for sx in [-0.64, 0.64]:
		box(g, Vector3(0.06, 0.06, 0.52), Vector3(sx, 0.78, -0.56), C_WOOD_DARK, Vector3(0.6, 0, 0))
	box(g, Vector3(1.36, 0.05, 0.5), Vector3(0, 0.25, -0.3), shade(C_WOOD, 0.84))
	# 绑绳 + 红浮标
	for sx in [-0.64, 0.64]:
		for j in 2:
			cyl(g, 0.07, 0.07, 0.05, Vector3(sx, 1.3 - j * 0.045, -0.3), C_ROPE, Vector3.ZERO, 10)
		sph(g, 0.07, Vector3(sx + sx * 0.08, 1.16, -0.18), Color(0.82, 0.3, 0.16), Vector3.ONE, 0.7, 10)
	# 三片网兜（半透明网格面）
	var net_mat := mat(Color(0.88, 0.78, 0.58, 0.55), 0.95, 0.0, Color(0, 0, 0), 0.55, true)
	var p1 := plane(g, Vector2(1.2, 1.0), Vector3(0, 0.74, -0.28), Color.WHITE)
	p1.material_override = net_mat
	p1.rotation = Vector3(0.24, 0, 0)
	var p2 := plane(g, Vector2(1.2, 1.0), Vector3(0, 0.74, -0.34), Color.WHITE)
	p2.material_override = net_mat
	p2.rotation = Vector3(-0.24, 0, 0)
	var p3 := plane(g, Vector2(1.1, 0.3), Vector3(0, 0.3, -0.3), Color.WHITE)
	p3.material_override = net_mat
	var bundle := box(g, Vector3(0.6, 0.18, 0.3), Vector3(0.1, 0.2, -0.28), Color(0.55, 0.68, 0.86), Vector3(0, 0.2, 0.05))
	bundle.name = "Bundle"
	bundle.visible = false
	return g

# ---------------------------------------------------------------- 漂浮物
static func make_debris(type: String) -> Node3D:
	var g := Node3D.new()
	match type:
		"plank":
			box(g, Vector3(1.38, 0.075, 0.3), Vector3(0, 0.04, 0), shade(C_WOOD, 0.95), Vector3(0, 0.1, 0))
			box(g, Vector3(1.02, 0.065, 0.25), Vector3(0.14, 0.12, 0.2), shade(C_WOOD, 0.82), Vector3(0, -0.16, 0))
			box(g, Vector3(0.9, 0.06, 0.2), Vector3(-0.1, 0.03, -0.2), shade(C_WOOD_DARK, 1.05), Vector3(0, 0.08, 0))
		"plastic":
			cyl(g, 0.08, 0.085, 0.36, Vector3(-0.24, 0.09, 0.05), C_PLASTIC, Vector3(0, 0.4, 1.45), 12, 0.0, 0.35)
			cyl(g, 0.035, 0.035, 0.06, Vector3(-0.46, 0.1, 0.14), C_BLUE, Vector3(0, 0.4, 1.45), 10, 0.0, 0.4)
			cyl(g, 0.12, 0.13, 0.34, Vector3(0.14, 0.1, 0.06), C_PLASTIC, Vector3(0, 0, 1.9), 12, 0.0, 0.35)
			cyl(g, 0.05, 0.05, 0.05, Vector3(0.36, 0.13, -0.02), C_BLUE, Vector3(0, 0, 1.9), 10, 0.0, 0.4)
		"palm_leaf":
			for i in 5:
				plane(g, Vector2(0.16, 1.3), Vector3((i - 2) * 0.07, 0.05, -0.4), Color(0.32, 0.62, 0.24), Vector3(-PI * 0.5 + 0.08, 0.4 + (i - 2) * 0.16, 0))
		"scrap":
			box(g, Vector3(0.6, 0.045, 0.4), Vector3(0, 0.06, 0), Color(0.6, 0.61, 0.63), Vector3(0.08, 0.3, 0), 0.7, 0.45)
			box(g, Vector3(0.3, 0.04, 0.2), Vector3(0.1, 0.11, 0.1), Color(0.52, 0.53, 0.55), Vector3(0, 0.6, 0.3), 0.7, 0.45)
			cyl(g, 0.055, 0.055, 0.7, Vector3(0.08, 0.1, 0.06), Color(0.56, 0.57, 0.6), Vector3(PI * 0.5, 0.5, 0), 9, 0.7, 0.45)
		"barrel":
			cyl(g, 0.4, 0.42, 0.82, Vector3(0, 0.22, 0), C_BLUE, Vector3.ZERO, 18, 0.0, 0.55)
			cyl(g, 0.35, 0.35, 0.05, Vector3(0, 0.65, 0), C_PLASTIC, Vector3.ZERO, 18, 0.0, 0.4)
			cyl(g, 0.425, 0.425, 0.05, Vector3(0, 0.36, 0), Color(0.3, 0.32, 0.34), Vector3.ZERO, 18, 0.4, 0.5)
			cyl(g, 0.435, 0.435, 0.05, Vector3(0, 0.14, 0), C_ROPE, Vector3.ZERO, 18)
		"crate":
			box(g, Vector3(0.74, 0.54, 0.74), Vector3(0, 0.18, 0), shade(C_WOOD, 0.82), Vector3.ZERO, 0.0, 0.78)
			box(g, Vector3(0.8, 0.1, 0.08), Vector3(0, 0.42, -0.36), C_WOOD_DARK)
			box(g, Vector3(0.8, 0.1, 0.08), Vector3(0, 0.42, 0.36), C_WOOD_DARK)
			box(g, Vector3(0.08, 0.62, 0.8), Vector3(-0.22, 0.18, 0), Color(0.68, 0.56, 0.36))
			box(g, Vector3(0.08, 0.62, 0.8), Vector3(0.22, 0.18, 0), Color(0.68, 0.56, 0.36))
	return g

# ---------------------------------------------------------------- 鲨鱼
static func make_shark() -> Node3D:
	var g := Node3D.new()
	var grey := Color(0.42, 0.46, 0.5)
	var light := Color(0.78, 0.8, 0.8)
	sph(g, 0.5, Vector3(0, 0, 0), grey, Vector3(1.0, 0.85, 3.0), 0.6, 14)
	sph(g, 0.42, Vector3(0, -0.12, 0.15), light, Vector3(0.95, 0.6, 2.2), 0.75, 12)
	# 背鳍
	box(g, Vector3(0.08, 0.55, 0.5), Vector3(0, 0.55, -0.1), grey, Vector3(0.5, 0, 0))
	# 尾鳍
	box(g, Vector3(0.08, 0.9, 0.55), Vector3(0, 0.15, -1.75), grey, Vector3(0.35, 0, 0))
	box(g, Vector3(0.08, 0.4, 0.35), Vector3(0, -0.2, -1.7), grey, Vector3(-0.5, 0, 0))
	# 胸鳍
	for sx in [-1, 1]:
		box(g, Vector3(0.75, 0.06, 0.36), Vector3(sx * 0.55, -0.15, 0.35), grey, Vector3(0, sx * 0.5, sx * -0.3))
	# 嘴 + 牙
	box(g, Vector3(0.34, 0.1, 0.2), Vector3(0, -0.2, 1.28), Color(0.62, 0.16, 0.16))
	for i in 5:
		box(g, Vector3(0.03, 0.07, 0.03), Vector3(-0.12 + i * 0.06, -0.14, 1.34), Color(0.95, 0.95, 0.92))
	return g

# ---------------------------------------------------------------- 岛屿
static func make_island(seed_v := 5) -> Node3D:
	var g := Node3D.new()
	var sand := Color(0.7, 0.58, 0.4)
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v
	cyl(g, 5.0, 7.0, 1.4, Vector3(0, -0.35, 0), sand, Vector3.ZERO, 26, 0.0, 0.95)
	cyl(g, 3.4, 5.0, 0.5, Vector3(0, 0.42, 0), sand, Vector3.ZERO, 24, 0.0, 0.95)
	cyl(g, 2.2, 3.4, 0.35, Vector3(0, 0.72, 0), Color(0.27, 0.44, 0.19), Vector3.ZERO, 22, 0.0, 0.95)
	# 棕榈树
	var palm_pos := [Vector3(-1.3, 0, -0.8), Vector3(0.9, 0, -1.4), Vector3(1.6, 0, 0.6), Vector3(-0.4, 0, 1.2)]
	for pi in palm_pos.size():
		var base: Vector3 = palm_pos[pi]
		var h := 3.4 + rng.randf() * 1.0
		var lean := Vector3((rng.randf() - 0.5) * 0.24, 0, (rng.randf() - 0.5) * 0.24)
		for i in 6:
			var t := float(i) / 6.0
			var c := base + Vector3(lean.x * h * t * t, 0.88 + h * t, lean.z * h * t * t)
			cyl(g, 0.13 - t * 0.05, 0.16 - t * 0.05, h / 6.0 + 0.08, c, shade(Color(0.52, 0.4, 0.28), 0.9 + rng.randf() * 0.2), Vector3(lean.z * 0.5, 0, -lean.x * 0.5), 8)
		var top := base + Vector3(lean.x * h, 0.88 + h, lean.z * h)
		for li in 7:
			var a := float(li) / 7.0 * TAU + rng.randf() * 0.3
			var leaf := plane(g, Vector2(0.55, 2.3), top + Vector3(cos(a) * 0.95, -0.2, sin(a) * 0.95), shade(Color(0.17, 0.44, 0.15), 0.85 + rng.randf() * 0.3), Vector3(-PI * 0.5 + 0.32, -a + PI * 0.5, 0), true)
			leaf.name = "leaf"
	# 岩石 / 灌木
	for i in 5:
		var a := rng.randf() * TAU
		var r := 2.6 + rng.randf() * 2.0
		sph(g, 0.35 + rng.randf() * 0.35, Vector3(cos(a) * r, 0.45, sin(a) * r), shade(Color(0.45, 0.44, 0.42), 0.85 + rng.randf() * 0.3), Vector3(1.2, 0.8, 1.0), 0.95, 7)
	for i in 6:
		var a := rng.randf() * TAU
		var r := 1.2 + rng.randf() * 1.6
		sph(g, 0.35, Vector3(cos(a) * r, 1.0, sin(a) * r), Color(0.2, 0.4, 0.17), Vector3(1.1, 0.7, 1.1), 0.9, 8)
	return g

# ---------------------------------------------------------------- 第一人称手持工具
static func make_hand_tool(tool: String) -> Node3D:
	var g := Node3D.new()
	match tool:
		"hook":
			cyl(g, 0.03, 0.03, 0.95, Vector3(0, 0.1, 0), shade(C_WOOD, 0.95), Vector3.ZERO, 10)
			cyl(g, 0.055, 0.055, 0.08, Vector3(0, 0.42, 0), C_ROPE, Vector3.ZERO, 10)
			cyl(g, 0.022, 0.022, 0.34, Vector3(0, 0.62, 0), C_METAL, Vector3(0, 0, 1.2), 10, 0.5, 0.4)
			box(g, Vector3(0.05, 0.34, 0.05), Vector3(-0.16, 0.78, 0), C_METAL, Vector3(0, 0, -0.5), 0.5, 0.4)
			box(g, Vector3(0.22, 0.05, 0.05), Vector3(-0.28, 0.68, 0), C_METAL, Vector3(0, 0, 0.4), 0.5, 0.4)
		"rod":
			cyl(g, 0.016, 0.022, 1.5, Vector3(0, 0.4, 0), shade(C_WOOD, 0.9), Vector3.ZERO, 8)
			cyl(g, 0.035, 0.035, 0.12, Vector3(0, -0.1, 0), C_ROPE, Vector3.ZERO, 10)
			cyl(g, 0.045, 0.045, 0.05, Vector3(0.06, 0.05, 0), C_METAL, Vector3(PI * 0.5, 0, 0), 10, 0.4)
			cyl(g, 0.05, 0.05, 0.04, Vector3(0.06, 0.02, 0), C_METAL, Vector3(PI * 0.5, 0, 0), 10, 0.4)
		"spear":
			cyl(g, 0.022, 0.026, 1.6, Vector3(0, 0.4, 0), shade(C_WOOD, 0.92), Vector3.ZERO, 8)
			cyl(g, 0.03, 0.04, 0.2, Vector3(0, 1.28, 0), Color(0.55, 0.56, 0.58), Vector3.ZERO, 8, 0.45, 0.45)
			cyl(g, 0.0, 0.05, 0.16, Vector3(0, 1.44, 0), Color(0.7, 0.71, 0.73), Vector3.ZERO, 8, 0.45, 0.4)
			cyl(g, 0.04, 0.04, 0.12, Vector3(0, 1.12, 0), C_ROPE, Vector3.ZERO, 10)
		"hammer":
			cyl(g, 0.03, 0.035, 0.8, Vector3(0, 0.15, 0), shade(C_WOOD, 0.9), Vector3.ZERO, 10)
			box(g, Vector3(0.34, 0.16, 0.16), Vector3(0, 0.58, 0), Color(0.62, 0.52, 0.36), Vector3(0, 0, 0.0))
			box(g, Vector3(0.06, 0.19, 0.19), Vector3(-0.17, 0.58, 0), C_METAL, Vector3.ZERO, 0.45)
			box(g, Vector3(0.06, 0.19, 0.19), Vector3(0.17, 0.58, 0), C_METAL, Vector3.ZERO, 0.45)
			cyl(g, 0.05, 0.05, 0.1, Vector3(0, 0.0, 0), C_ROPE, Vector3.ZERO, 10)
	return g
