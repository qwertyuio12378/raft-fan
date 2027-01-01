# 全部界面：主菜单 / HUD（状态条、10 格快捷栏、提示、触屏摇杆与按钮）/ 制作背包 / 建造菜单 / 暂停 / 帮助 / 死亡
extends CanvasLayer

const G = preload("res://scripts/data.gd")
var TOUCH := false

const C_CREAM := Color("#f4e3c0")
const C_WOOD_PANEL := Color("#9b6b3f")
const C_WOOD_DARK := Color("#3a2210")
const C_SLOT := Color("#e0c999")
const C_SLOT_EMPTY := Color("#b8996a")
const C_ACCENT := Color("#ffe9b0")

class Joy extends Control:
	signal moved(v: Vector2)
	var touch_idx := -1
	var vec := Vector2.ZERO
	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventScreenTouch:
			if e.pressed and touch_idx == -1:
				touch_idx = e.index
				_update(e.position)
				accept_event()
			elif not e.pressed and e.index == touch_idx:
				touch_idx = -1
				vec = Vector2.ZERO
				moved.emit(vec)
				queue_redraw()
				accept_event()
		elif e is InputEventScreenDrag and e.index == touch_idx:
			_update(e.position)
			accept_event()
	func _update(p: Vector2) -> void:
		var c := size * 0.5
		var r := minf(size.x, size.y) * 0.36
		vec = (p - c) / r
		if vec.length() > 1.0:
			vec = vec.normalized()
		moved.emit(vec)
		queue_redraw()
	func _draw() -> void:
		var c := size * 0.5
		var r := minf(size.x, size.y) * 0.36
		draw_circle(c, r + 6.0, Color(0.12, 0.08, 0.04, 0.35))
		draw_circle(c, r, Color(0.95, 0.88, 0.72, 0.22))
		draw_arc(c, r, 0, TAU, 48, Color(1, 0.93, 0.78, 0.7), 3.0, true)
		var kr := r * 0.42
		draw_circle(c + vec * r, kr + 3.0, Color(0.1, 0.06, 0.03, 0.5))
		draw_circle(c + vec * r, kr, Color(0.93, 0.82, 0.6, 0.92))

var game
var root: Control
var hud: Control
var day_lbl: Label
var bar_water: ProgressBar
var bar_food: ProgressBar
var bar_health: ProgressBar
var hotbar_box: HBoxContainer
var hotbar_panel: PanelContainer
var prompt_lbl: Label
var nav_lbl: Label
var toast_lbl: Label
var toast_t := 0.0
var crosshair: Label
var joy: Joy
var touch_ui: Control
var btn_use: Button
var btn_interact: Button
var btn_dock: Button
var touch_look_zone := -1

var menu_modal: Control
var btn_continue: Button
var pause_modal: Control
var help_modal: Control
var dead_modal: Control
var craft_modal: Control
var recipe_list: VBoxContainer
var recipe_detail: VBoxContainer
var inv_grid: GridContainer
var build_root: Control
var build_info: VBoxContainer
var build_tabs: VBoxContainer
var placing_bar: PanelContainer
var placing_info: HBoxContainer
var sel_recipe := "rope"
var sel_build := "foundation"
var sel_cat := "struct"
var storage_modal: Control
var storage_title: Label
var storage_left: VBoxContainer
var storage_slots: GridContainer
var storage_tile_ref = null
var _hot_sig := ""

var font_main: FontVariation
var font_bold: FontVariation

func _make_fonts() -> void:
	var lat: Font = load("res://assets/fonts/Latin.ttf")
	var latb: Font = load("res://assets/fonts/LatinBold.ttf")
	var cjk: Font = load("res://assets/fonts/CJK.ttf")
	font_main = FontVariation.new()
	font_main.base_font = lat
	font_main.fallbacks = [cjk]
	font_bold = FontVariation.new()
	font_bold.base_font = latb
	font_bold.fallbacks = [cjk]
	font_bold.variation_embolden = 0.55

func _ready() -> void:
	layer = 10
	TOUCH = OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")
	_make_fonts()
	var th := Theme.new()
	th.default_font = font_main
	th.default_font_size = 18
	root = Control.new()
	root.theme = th
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	_build_hud()
	_build_build_sheet()
	_build_craft()
	_build_storage()
	_build_pause()
	_build_help()
	_build_dead()
	_build_menu()
	hide_all_modals()

# ------------------------------------------------------------ 样式工具
func _sb(bg: Color, border := C_WOOD_DARK, bw := 2, radius := 5, pad := 0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(bw)
	s.set_corner_radius_all(radius)
	if pad > 0:
		s.set_content_margin_all(pad)
	else:
		s.content_margin_left = 4; s.content_margin_right = 4; s.content_margin_top = 2; s.content_margin_bottom = 2
	return s

var _tex_cache := {}

func _tex(tex_name: String) -> Texture2D:
	if _tex_cache.has(tex_name): return _tex_cache[tex_name]
	var p := "res://assets/raftui/%s.png" % tex_name
	var t: Texture2D = load(p) if ResourceLoader.exists(p) else null
	_tex_cache[tex_name] = t
	return t

func _sbt(tex_name: String, ml := 24, mt := 24, mr := 24, mb := 24, pad := 0, mod := Color.WHITE) -> StyleBox:
	var t := _tex(tex_name)
	if t == null:
		return _sb(Color("#8a5a33"), C_WOOD_DARK, 2, 5, 4)
	var s := StyleBoxTexture.new()
	s.texture = t
	s.texture_margin_left = ml; s.texture_margin_top = mt; s.texture_margin_right = mr; s.texture_margin_bottom = mb
	s.modulate_color = mod
	if pad > 0:
		s.set_content_margin_all(pad)
	else:
		s.content_margin_left = 4; s.content_margin_right = 4; s.content_margin_top = 2; s.content_margin_bottom = 2
	return s

func _tex_panel(tex_name: String, pad := 14) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _sbt(tex_name, 90, 90, 90, 90, pad))
	return p

func _tex_icon_button(b: Button, tex_name: String) -> void:
	var t := _tex(tex_name)
	if t == null: return
	b.text = ""
	b.icon = t
	b.expand_icon = true
	b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	b.add_theme_stylebox_override("normal", StyleBoxEmpty.new())
	b.add_theme_stylebox_override("hover", StyleBoxEmpty.new())
	b.add_theme_stylebox_override("pressed", StyleBoxEmpty.new())
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())

func _label(text: String, size := 18, col := C_CREAM, outline := 0) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	if outline > 0:
		l.add_theme_constant_override("outline_size", outline)
		l.add_theme_color_override("font_outline_color", Color(0.05, 0.03, 0.01, 0.95))
	return l

func _button(text: String, cb: Callable, size := 18, min_size := Vector2(0, 40)) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", size)
	b.add_theme_color_override("font_color", C_CREAM)
	b.add_theme_color_override("font_hover_color", Color.WHITE)
	b.add_theme_color_override("font_pressed_color", C_CREAM)
	b.add_theme_color_override("font_disabled_color", Color(0.75, 0.68, 0.55, 0.6))
	b.add_theme_stylebox_override("normal", _sb(Color("#8a5a33"), C_WOOD_DARK, 2, 5, 6))
	b.add_theme_stylebox_override("hover", _sb(Color("#a06d40"), C_ACCENT, 2, 5, 6))
	b.add_theme_stylebox_override("pressed", _sb(Color("#6f4626"), C_WOOD_DARK, 2, 5, 6))
	b.add_theme_stylebox_override("disabled", _sb(Color("#6b533a"), C_WOOD_DARK, 2, 5, 6))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.custom_minimum_size = min_size
	if cb.is_valid():
		b.pressed.connect(cb)
	return b

func _panel(bg := C_WOOD_PANEL, border := C_WOOD_DARK, bw := 3, radius := 6, pad := 10) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _sb(bg, border, bw, radius, pad))
	return p

func _icon_rect(id: String, sz: float) -> TextureRect:
	var t := TextureRect.new()
	t.texture = G.icon(id)
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.custom_minimum_size = Vector2(sz, sz)
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return t

func _clear(n: Node) -> void:
	for c in n.get_children():
		n.remove_child(c)
		c.queue_free()

func _full_rect(c: Control) -> void:
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.anchor_left = 0; c.anchor_top = 0; c.anchor_right = 1; c.anchor_bottom = 1

# ------------------------------------------------------------ HUD
func _build_hud() -> void:
	hud = Control.new()
	_full_rect(hud)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(hud)

	# 左下日期时间
	day_lbl = _label("第 1 天 · 08:30", 15, C_CREAM, 5)
	day_lbl.anchor_left = 0; day_lbl.anchor_top = 1; day_lbl.anchor_right = 0; day_lbl.anchor_bottom = 1
	day_lbl.offset_left = 16; day_lbl.offset_top = -160; day_lbl.offset_right = 220; day_lbl.offset_bottom = -134
	day_lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(day_lbl)

	# 左下三条状态条
	var bars := VBoxContainer.new()
	bars.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	bars.anchor_left = 0; bars.anchor_top = 1; bars.anchor_right = 0; bars.anchor_bottom = 1
	bars.offset_left = 16; bars.offset_top = -132; bars.offset_right = 200; bars.offset_bottom = -10
	bars.add_theme_constant_override("separation", 6)
	bars.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(bars)
	bar_water = _make_bar(Color("#5fb6d8"), bars)
	bar_food = _make_bar(Color("#c9a25e"), bars)
	bar_health = _make_bar(Color("#c8402e"), bars)

	# 右上两个按钮
	var top_btns := HBoxContainer.new()
	top_btns.anchor_left = 1; top_btns.anchor_top = 0; top_btns.anchor_right = 1; top_btns.anchor_bottom = 0
	top_btns.offset_left = -196; top_btns.offset_top = 10; top_btns.offset_right = -10; top_btns.offset_bottom = 58
	top_btns.alignment = BoxContainer.ALIGNMENT_END
	top_btns.add_theme_constant_override("separation", 8)
	hud.add_child(top_btns)
	var b_craft := _button("背包", func(): game.open_craft(), 16, Vector2(54, 52))
	b_craft.name = "btnCraft"
	_tex_icon_button(b_craft, "btn_pack")
	top_btns.add_child(b_craft)
	var b_pause := _button("≡", func(): game.toggle_pause(), 22, Vector2(54, 52))
	b_pause.name = "btnPause"
	_tex_icon_button(b_pause, "btn_menu")
	top_btns.add_child(b_pause)

	# 快捷栏（底部居中木条 + 10 格）
	var hc := CenterContainer.new()
	hc.anchor_left = 0.5; hc.anchor_top = 1; hc.anchor_right = 0.5; hc.anchor_bottom = 1
	hc.offset_left = -320; hc.offset_right = 320; hc.offset_top = -78; hc.offset_bottom = -8
	hc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(hc)
	hotbar_panel = _panel(Color(0.13, 0.08, 0.04, 0.52), Color(0, 0, 0, 0), 0, 9, 6)
	hotbar_panel.name = "hotbar"
	hc.add_child(hotbar_panel)
	hotbar_box = HBoxContainer.new()
	hotbar_box.add_theme_constant_override("separation", 4)
	hotbar_panel.add_child(hotbar_box)

	# 提示文字
	prompt_lbl = _label("", 18, C_CREAM, 6)
	prompt_lbl.anchor_left = 0.0; prompt_lbl.anchor_right = 1.0; prompt_lbl.anchor_top = 1; prompt_lbl.anchor_bottom = 1
	prompt_lbl.offset_top = -136; prompt_lbl.offset_bottom = -104
	prompt_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt_lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(prompt_lbl)
	nav_lbl = _label("", 14, C_CREAM, 4)
	nav_lbl.anchor_left = 0.0; nav_lbl.anchor_right = 1.0; nav_lbl.anchor_top = 0.0; nav_lbl.anchor_bottom = 0.0
	nav_lbl.offset_top = 54; nav_lbl.offset_bottom = 78
	nav_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nav_lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	nav_lbl.visible = false
	hud.add_child(nav_lbl)

	# 准星
	crosshair = _label("+", 22, Color(1, 1, 1, 0.85), 4)
	crosshair.anchor_left = 0.5; crosshair.anchor_top = 0.5; crosshair.anchor_right = 0.5; crosshair.anchor_bottom = 0.5
	crosshair.offset_left = -10; crosshair.offset_top = -16; crosshair.offset_right = 10; crosshair.offset_bottom = 14
	crosshair.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	crosshair.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(crosshair)

	# 顶部提示 toast
	toast_lbl = _label("", 20, C_CREAM, 6)
	toast_lbl.anchor_left = 0.25; toast_lbl.anchor_right = 0.75; toast_lbl.anchor_top = 0; toast_lbl.anchor_bottom = 0
	toast_lbl.offset_top = 18; toast_lbl.offset_bottom = 52
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	toast_lbl.visible = false
	hud.add_child(toast_lbl)

	# 触屏控件
	touch_ui = Control.new()
	_full_rect(touch_ui)
	touch_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(touch_ui)
	if TOUCH:
		joy = Joy.new()
		joy.anchor_left = 0; joy.anchor_top = 1; joy.anchor_right = 0; joy.anchor_bottom = 1
		joy.offset_left = 14; joy.offset_top = -204; joy.offset_right = 194; joy.offset_bottom = -24
		joy.moved.connect(func(v): game.set_joy(v))
		touch_ui.add_child(joy)
		btn_use = _round_btn("使用", 96, func(): game.on_use_pressed())
		btn_use.anchor_left = 1; btn_use.anchor_top = 1; btn_use.anchor_right = 1; btn_use.anchor_bottom = 1
		btn_use.offset_left = -124; btn_use.offset_top = -134; btn_use.offset_right = -28; btn_use.offset_bottom = -38
		btn_use.name = "btnUse"
		touch_ui.add_child(btn_use)
		btn_interact = _round_btn("互动", 82, func(): game.on_interact_pressed())
		btn_interact.anchor_left = 1; btn_interact.anchor_top = 1; btn_interact.anchor_right = 1; btn_interact.anchor_bottom = 1
		btn_interact.offset_left = -222; btn_interact.offset_top = -116; btn_interact.offset_right = -140; btn_interact.offset_bottom = -34
		btn_interact.name = "btnInteract"
		touch_ui.add_child(btn_interact)
	else:
		# 桌面端：底部小字快捷键提示
		var tip := _label("WASD 移动 · 左键 使用\nE 互动 · B 背包 · Esc 暂停\n1-4 切工具 · 开船靠岛", 12, Color(1, 0.95, 0.85, 0.78), 4)
		tip.anchor_left = 0; tip.anchor_top = 0; tip.anchor_right = 0; tip.anchor_bottom = 0
		tip.offset_left = 12; tip.offset_top = 10; tip.offset_right = 240; tip.offset_bottom = 70
		tip.mouse_filter = Control.MOUSE_FILTER_IGNORE
		hud.add_child(tip)

func _round_btn(text: String, sz: float, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", 20)
	b.add_theme_color_override("font_color", C_CREAM)
	b.add_theme_stylebox_override("normal", _sb(Color(0.55, 0.36, 0.2, 0.85), Color("#f0d9a8"), 2, 100, 4))
	b.add_theme_stylebox_override("hover", _sb(Color(0.66, 0.44, 0.25, 0.9), C_ACCENT, 2, 100, 4))
	b.add_theme_stylebox_override("pressed", _sb(Color(0.42, 0.28, 0.15, 0.95), Color("#f0d9a8"), 2, 100, 4))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.custom_minimum_size = Vector2(sz, sz)
	b.pressed.connect(cb)
	return b

func _make_bar(fill: Color, parent: Node) -> ProgressBar:
	var p := ProgressBar.new()
	p.max_value = 100.0
	p.value = 100.0
	p.show_percentage = false
	p.custom_minimum_size = Vector2(176, 24)
	p.add_theme_stylebox_override("background", _sb(Color(0.16, 0.1, 0.05), Color(0.85, 0.72, 0.5), 2, 8))
	p.add_theme_stylebox_override("fill", _sb(fill, fill.darkened(0.25), 2, 8))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(p)
	return p

func refresh_hotbar(g) -> void:
	var owned: Array = []
	for t in G.TOOLS:
		if t.id in ["rod", "spear", "axe"] and not bool(g.tools.get(t.id, false)): continue
		owned.append(t)
	var sig: String = String(g.tool) + "|"
	for t in owned: sig += t.id + ","
	if sig == _hot_sig: return
	_hot_sig = sig
	_clear(hotbar_box)
	var sz := 42.0 if TOUCH else 54.0
	for i in 10:
		var cell := Panel.new()
		cell.custom_minimum_size = Vector2(sz, sz)
		cell.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if i < owned.size():
			var t: Dictionary = owned[i]
			var selected: bool = g.tool == t.id
			cell.add_theme_stylebox_override("panel", _sbt("slot_frame", 26, 26, 26, 26, 2, Color(1.18, 1.08, 0.86) if selected else Color.WHITE))
			if TOUCH or true:
				var btn := Button.new()
				btn.flat = true
				btn.add_theme_stylebox_override("normal", StyleBoxEmpty.new())
				btn.add_theme_stylebox_override("hover", StyleBoxEmpty.new())
				btn.add_theme_stylebox_override("pressed", StyleBoxEmpty.new())
				btn.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
				btn.set_anchors_preset(Control.PRESET_FULL_RECT)
				btn.pressed.connect(func(): game.set_tool(t.id))
				cell.add_child(btn)
			var ic := _icon_rect(t.id, sz - 12.0)
			ic.set_anchors_preset(Control.PRESET_CENTER)
			ic.anchor_left = 0.5; ic.anchor_right = 0.5; ic.anchor_top = 0.5; ic.anchor_bottom = 0.5
			ic.offset_left = -(sz - 12.0) * 0.5; ic.offset_right = (sz - 12.0) * 0.5
			ic.offset_top = -(sz - 12.0) * 0.5; ic.offset_bottom = (sz - 12.0) * 0.5
			cell.add_child(ic)
			var k := _label(str(i + 1), 11, C_CREAM, 3)
			k.position = Vector2(4, 1)
			cell.add_child(k)
		else:
			cell.add_theme_stylebox_override("panel", _sbt("slot_frame", 26, 26, 26, 26, 2, Color(1, 1, 1, 0.5)))
		hotbar_box.add_child(cell)

func set_nav(t: String) -> void:
	if nav_lbl == null: return
	if nav_lbl.text != t:
		nav_lbl.text = t
		nav_lbl.visible = t != ""

func set_prompt(t: String) -> void:
	if prompt_lbl.text != t:
		prompt_lbl.text = t
		prompt_lbl.visible = t != ""

func day_label_set(d: int, h: int, m: int) -> void:
	var t := "第 %d 天 · %02d:%02d" % [d, h, m]
	if day_lbl.text != t:
		day_lbl.text = t

func set_bars(water: float, food: float, health: float) -> void:
	bar_water.value = water
	bar_food.value = food
	bar_health.value = health

func toast(t: String) -> void:
	toast_lbl.text = t
	toast_lbl.visible = true
	toast_t = 2.4

func _process(dt: float) -> void:
	if toast_t > 0.0:
		toast_t -= dt
		if toast_t <= 0.0:
			toast_lbl.visible = false

# ------------------------------------------------------------ 通用模态框
func _modal(dim_alpha := 0.5) -> Array:
	var m := Control.new()
	_full_rect(m)
	m.visible = false
	root.add_child(m)
	var dim := ColorRect.new()
	dim.color = Color(0.03, 0.02, 0.01, dim_alpha)
	_full_rect(dim)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	m.add_child(dim)
	var cc := CenterContainer.new()
	_full_rect(cc)
	cc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	m.add_child(cc)
	return [m, cc]

func _close_row(title: String, cb: Callable) -> HBoxContainer:
	var row := HBoxContainer.new()
	var l := _label(title, 20, C_CREAM)
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(l)
	var x := _button("✕", cb, 16, Vector2(34, 30))
	row.add_child(x)
	return row

# ------------------------------------------------------------ 制作 / 背包
func _build_craft() -> void:
	var mm := _modal(0.55)
	craft_modal = mm[0]
	var panel := _tex_panel("menu_bg", 14)
	panel.custom_minimum_size = Vector2(940, 500)
	mm[1].add_child(panel)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	panel.add_child(h)

	# 左：配方列表
	var col1 := VBoxContainer.new()
	col1.custom_minimum_size = Vector2(250, 0)
	col1.add_child(_close_row("制作 CRAFT", func(): game.close_craft()))
	recipe_list = VBoxContainer.new()
	recipe_list.add_theme_constant_override("separation", 4)
	recipe_list.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col1.add_child(recipe_list)
	h.add_child(col1)

	# 中：配方详情
	recipe_detail = VBoxContainer.new()
	recipe_detail.custom_minimum_size = Vector2(240, 0)
	recipe_detail.add_theme_constant_override("separation", 8)
	h.add_child(recipe_detail)

	# 右：INVENTORY 5×4
	var col3 := VBoxContainer.new()
	col3.custom_minimum_size = Vector2(380, 0)
	col3.add_theme_constant_override("separation", 8)
	var it := _label("INVENTORY", 18, C_CREAM)
	it.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col3.add_child(it)
	inv_grid = GridContainer.new()
	inv_grid.columns = 5
	inv_grid.add_theme_constant_override("h_separation", 4)
	inv_grid.add_theme_constant_override("v_separation", 4)
	col3.add_child(inv_grid)
	var strip := ColorRect.new()
	strip.color = Color("#7a4f2a")
	strip.custom_minimum_size = Vector2(0, 22)
	col3.add_child(strip)
	h.add_child(col3)
	craft_modal.visible = false

func refresh_craft() -> void:
	if craft_modal == null or not craft_modal.visible: return
	var g = game
	# 配方列表
	_clear(recipe_list)
	for r in G.RECIPES:
		var is_tool_owned: bool = r.has("tool") and g.tools.get(r.tool, false)
		var out_id: String = (r.out.keys() as Array)[0]
		if is_tool_owned:
			continue
		var b := Button.new()
		b.custom_minimum_size = Vector2(0, 48)
		b.add_theme_font_size_override("font_size", 16)
		var sel: bool = sel_recipe == r.id
		b.add_theme_stylebox_override("normal", _sb(Color("#c19a63") if sel else Color("#8a5a33"), C_ACCENT if sel else C_WOOD_DARK, 2, 4, 6))
		b.add_theme_stylebox_override("hover", _sb(Color("#c19a63"), C_ACCENT, 2, 4, 6))
		b.add_theme_stylebox_override("pressed", _sb(Color("#b08a55"), C_WOOD_DARK, 2, 4, 6))
		b.add_theme_color_override("font_color", C_CREAM if not sel else Color("#2c1908"))
		b.pressed.connect(func(): sel_recipe = r.id; refresh_craft())
		var hb := HBoxContainer.new()
		hb.set_anchors_preset(Control.PRESET_FULL_RECT)
		hb.offset_left = 8; hb.offset_right = -8
		hb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		hb.add_child(_icon_rect(out_id, 34))
		var nm := _label(G.ITEMS[out_id].name, 16, Color("#2c1908") if sel else C_CREAM)
		nm.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		hb.add_child(nm)
		b.add_child(hb)
		recipe_list.add_child(b)
	# 详情
	_clear(recipe_detail)
	var rec: Dictionary = G.RECIPES[0]
	for r in G.RECIPES:
		if r.id == sel_recipe: rec = r; break
	if rec.has("tool") and g.tools.get(rec.tool, false):
		sel_recipe = "rope"
		for r in G.RECIPES:
			if r.id == sel_recipe: rec = r
	var out_id2: String = (rec.out.keys() as Array)[0]
	var head := _label("配方", 18, C_CREAM)
	recipe_detail.add_child(head)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	var big := _icon_rect(out_id2, 62)
	row.add_child(big)
	var nv := VBoxContainer.new()
	nv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	nv.add_child(_label(G.ITEMS[out_id2].name, 22, C_CREAM))
	var d := _label(rec.desc, 13, Color(0.95, 0.88, 0.75, 0.85))
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	nv.add_child(d)
	row.add_child(nv)
	recipe_detail.add_child(row)
	recipe_detail.add_child(_label("材料需求  REQUIREMENTS", 15, C_ACCENT))
	var can_craft := true
	for mid in rec.cost.keys():
		var need: int = rec.cost[mid]
		var have: int = g.inv.get(mid, 0)
		var ok := have >= need
		if not ok: can_craft = false
		var cr := HBoxContainer.new()
		cr.add_child(_icon_rect(mid, 30))
		var ml := _label(G.ITEMS[mid].name, 15, C_CREAM)
		ml.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		cr.add_child(ml)
		var cl := _label("%d/%d" % [have, need], 15, Color("#7dffb0") if ok else Color("#ff8b7c"))
		cr.add_child(cl)
		recipe_detail.add_child(cr)
	var sp := Control.new()
	sp.size_flags_vertical = Control.SIZE_EXPAND_FILL
	recipe_detail.add_child(sp)
	var cb := _button("制作 CRAFT", func(): game.on_craft(rec.id), 20, Vector2(0, 52))
	cb.disabled = not can_craft
	cb.add_theme_stylebox_override("normal", _sbt("craft_btn_normal", 34, 34, 34, 34, 6))
	cb.add_theme_stylebox_override("hover", _sbt("craft_btn_hl", 34, 34, 34, 34, 6))
	cb.add_theme_stylebox_override("pressed", _sbt("craft_btn_hl", 34, 34, 34, 34, 6, Color(0.88, 0.88, 0.88)))
	cb.add_theme_stylebox_override("disabled", _sbt("craft_btn_disabled", 22, 14, 22, 14, 6))
	recipe_detail.add_child(cb)

	# 背包 5×4 = 20 格
	_clear(inv_grid)
	var ids: Array = []
	for k in g.inv.keys():
		if g.inv[k] > 0: ids.append(k)
	for i in 20:
		var cell := Panel.new()
		cell.custom_minimum_size = Vector2(64, 64)
		cell.add_theme_stylebox_override("panel", _sbt("slot_frame", 26, 26, 26, 26, 2, Color.WHITE if i < ids.size() else Color(1, 1, 1, 0.5)))
		if i < ids.size():
			var id: String = ids[i]
			var ic := _icon_rect(id, 46)
			ic.position = Vector2(9, 8)
			ic.size = Vector2(46, 46)
			cell.add_child(ic)
			var cnt := _label(str(g.inv[id]), 13, C_CREAM, 4)
			cnt.position = Vector2(40, 42)
			cell.add_child(cnt)
			var it2: Dictionary = G.ITEMS.get(id, {})
			if it2.has("food") or it2.has("water"):
				var btn := Button.new()
				btn.flat = true
				btn.tooltip_text = "点击食用/饮用"
				for st in ["normal", "hover", "pressed", "focus"]:
					btn.add_theme_stylebox_override(st, StyleBoxEmpty.new())
				btn.set_anchors_preset(Control.PRESET_FULL_RECT)
				btn.pressed.connect(func(): game.on_use_item(id))
				cell.add_child(btn)
		inv_grid.add_child(cell)

func open_craft() -> void:
	craft_modal.visible = true
	refresh_craft()

func close_craft() -> void:
	craft_modal.visible = false

# ------------------------------------------------------------ 储物箱
func _build_storage() -> void:
	var mm := _modal(0.55)
	storage_modal = mm[0]
	var panel := _tex_panel("menu_bg", 14)
	panel.custom_minimum_size = Vector2(760, 440)
	mm[1].add_child(panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	panel.add_child(v)
	var row0 := HBoxContainer.new()
	storage_title = _label("储物箱", 22, C_CREAM)
	storage_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row0.add_child(storage_title)
	row0.add_child(_button("✕", func(): close_storage(), 16, Vector2(34, 30)))
	v.add_child(row0)
	var cols := HBoxContainer.new()
	cols.add_theme_constant_override("separation", 16)
	cols.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(cols)
	var left_col := VBoxContainer.new()
	left_col.custom_minimum_size = Vector2(330, 0)
	left_col.add_theme_constant_override("separation", 4)
	left_col.add_child(_label("背包（点击存入）", 15, C_ACCENT))
	var sl := ScrollContainer.new()
	sl.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sl.custom_minimum_size = Vector2(330, 300)
	sl.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	left_col.add_child(sl)
	storage_left = VBoxContainer.new()
	storage_left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	storage_left.add_theme_constant_override("separation", 3)
	sl.add_child(storage_left)
	cols.add_child(left_col)
	var right_col := VBoxContainer.new()
	right_col.custom_minimum_size = Vector2(350, 0)
	right_col.add_theme_constant_override("separation", 6)
	right_col.add_child(_label("箱内（8 格，点击取出）", 15, C_ACCENT))
	storage_slots = GridContainer.new()
	storage_slots.columns = 4
	storage_slots.add_theme_constant_override("h_separation", 6)
	storage_slots.add_theme_constant_override("v_separation", 6)
	right_col.add_child(storage_slots)
	cols.add_child(right_col)
	storage_modal.visible = false

func open_storage(t) -> void:
	storage_tile_ref = t
	storage_modal.visible = true
	refresh_storage()

func close_storage() -> void:
	storage_modal.visible = false
	storage_tile_ref = null
	_hot_sig = ""
	if game and game.has_method("close_storage"):
		game.close_storage()

func refresh_storage() -> void:
	if storage_modal == null or not storage_modal.visible: return
	var t = storage_tile_ref
	if t == null or t.structure == null: return
	var g = game
	storage_title.text = "储物箱（%d/8 格）" % t.structure.items.size()
	_clear(storage_left)
	var ids: Array = []
	for k in g.inv.keys():
		if int(g.inv[k]) > 0: ids.append(k)
	if ids.size() == 0:
		storage_left.add_child(_label("背包是空的", 14, Color(0.95, 0.88, 0.75, 0.8)))
	for id in ids:
		var full: bool = not t.structure.items.has(id) and t.structure.items.size() >= 8
		var b := Button.new()
		b.custom_minimum_size = Vector2(0, 46)
		b.disabled = full
		b.add_theme_stylebox_override("normal", _sb(Color("#8a5a33"), C_WOOD_DARK, 2, 4, 4))
		b.add_theme_stylebox_override("hover", _sb(Color("#a06d40"), C_ACCENT, 2, 4, 4))
		b.add_theme_stylebox_override("pressed", _sb(Color("#6f4626"), C_WOOD_DARK, 2, 4, 4))
		b.add_theme_stylebox_override("disabled", _sb(Color("#5c4a36"), C_WOOD_DARK, 2, 4, 4))
		b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
		b.pressed.connect(func():
			if game.storage_put(storage_tile_ref, String(id)):
				refresh_storage())
		var hb := HBoxContainer.new()
		hb.set_anchors_preset(Control.PRESET_FULL_RECT)
		hb.offset_left = 6; hb.offset_right = -6
		hb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		hb.add_child(_icon_rect(String(id), 34))
		var nm := _label(String(G.ITEMS.get(id, {}).get("name", id)), 15, C_CREAM)
		nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		nm.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		hb.add_child(nm)
		hb.add_child(_label("×%d  →" % int(g.inv[id]), 14, C_ACCENT))
		b.add_child(hb)
		storage_left.add_child(b)
	_clear(storage_slots)
	var items: Dictionary = t.structure.items
	var keys: Array = items.keys()
	for i in 8:
		var cell := Panel.new()
		cell.custom_minimum_size = Vector2(76, 76)
		cell.add_theme_stylebox_override("panel", _sbt("slot_frame", 26, 26, 26, 26, 2, Color.WHITE if i < keys.size() else Color(1, 1, 1, 0.5)))
		if i < keys.size():
			var id2: String = String(keys[i])
			var ic := _icon_rect(id2, 46)
			ic.position = Vector2(15, 10)
			ic.size = Vector2(46, 46)
			cell.add_child(ic)
			var cnt := _label("×%d" % int(items[id2]), 13, C_CREAM, 4)
			cnt.position = Vector2(44, 52)
			cell.add_child(cnt)
			var btn2 := Button.new()
			btn2.flat = true
			for st in ["normal", "hover", "pressed", "focus"]:
				btn2.add_theme_stylebox_override(st, StyleBoxEmpty.new())
			btn2.set_anchors_preset(Control.PRESET_FULL_RECT)
			btn2.pressed.connect(func():
				if game.storage_take(storage_tile_ref, id2):
					refresh_storage())
			cell.add_child(btn2)
		storage_slots.add_child(cell)

# ------------------------------------------------------------ 建造菜单
func _build_build_sheet() -> void:
	build_root = Control.new()
	_full_rect(build_root)
	build_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	build_root.visible = false
	hud.add_child(build_root)
	var cc := CenterContainer.new()
	_full_rect(cc)
	cc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cc.offset_top = -40
	build_root.add_child(cc)
	var panel := _tex_panel("menu_bg", 14)
	panel.mouse_filter = Control.MOUSE_FILTER_STOP
	cc.add_child(panel)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	panel.add_child(h)
	build_info = VBoxContainer.new()
	build_info.custom_minimum_size = Vector2(268, 250)
	build_info.add_theme_constant_override("separation", 6)
	h.add_child(build_info)
	build_tabs = VBoxContainer.new()
	build_tabs.add_theme_constant_override("separation", 8)
	h.add_child(build_tabs)

	# 放置模式底条（快捷栏上方）
	var holder := Control.new()
	_full_rect(holder)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	build_root.add_child(holder)
	placing_bar = _tex_panel("menu_bg", 8)
	placing_bar.anchor_left = 0.5; placing_bar.anchor_right = 0.5; placing_bar.anchor_top = 1; placing_bar.anchor_bottom = 1
	placing_bar.offset_left = -300; placing_bar.offset_right = 300; placing_bar.offset_top = -196; placing_bar.offset_bottom = -96
	placing_bar.mouse_filter = Control.MOUSE_FILTER_STOP
	holder.add_child(placing_bar)
	placing_info = HBoxContainer.new()
	placing_info.add_theme_constant_override("separation", 8)
	placing_bar.add_child(placing_info)

func _build_in_cat(cat: String) -> Array:
	var out: Array = []
	for b in G.BUILDS:
		if String(b.get("cat", "struct")) == cat: out.append(b)
	return out

func refresh_build_sheet() -> void:
	var g = game
	var cur: Dictionary = G.BUILDS[0]
	for x in G.BUILDS:
		if x.id == sel_build: cur = x; break
	if String(cur.get("cat", "struct")) != sel_cat:
		sel_cat = String(cur.get("cat", "struct"))
	# ---- 左：选中蓝图详情
	_clear(build_info)
	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 8)
	top.add_child(_icon_rect(cur.id, 76))
	var tv := VBoxContainer.new()
	tv.add_child(_label(cur.name, 21, C_CREAM))
	var d := _label(cur.desc, 12, Color(0.95, 0.88, 0.75, 0.85))
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	d.custom_minimum_size = Vector2(172, 0)
	tv.add_child(d)
	top.add_child(tv)
	build_info.add_child(top)
	build_info.add_child(_label("材料需求  REQUIREMENTS", 14, C_ACCENT))
	for mid in cur.cost.keys():
		var need: int = int(cur.cost[mid])
		var have: int = int(g.inv.get(mid, 0))
		var ok := have >= need
		var r := HBoxContainer.new()
		r.add_child(_icon_rect(mid, 28))
		var ml := _label(G.ITEMS[mid].name, 14, C_CREAM)
		ml.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		r.add_child(ml)
		r.add_child(_label("%d/%d" % [have, need], 14, Color("#7dffb0") if ok else Color("#ff8b7c")))
		build_info.add_child(r)
	var hits: int = int(cur.get("hits", 3))
	var hint := _label("建造流程：点右侧蓝图 → 对准木筏左键放蓝图\n每敲一下扣一份材料，共敲 %d 下完工\nR 旋转屋顶/地板 · 右键取消 · 石斧拆除返还材料" % hits, 11, Color(0.95, 0.88, 0.75, 0.72))
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hint.custom_minimum_size = Vector2(260, 0)
	build_info.add_child(hint)
	# ---- 右：分类页签 + 图标网格（4 列）
	_clear(build_tabs)
	var cat_row := HBoxContainer.new()
	cat_row.add_theme_constant_override("separation", 6)
	build_tabs.add_child(cat_row)
	for c in G.CATS:
		var cb := Button.new()
		cb.text = c.name
		cb.custom_minimum_size = Vector2(112, 38)
		cb.add_theme_font_size_override("font_size", 16)
		var on: bool = sel_cat == c.id
		cb.add_theme_color_override("font_color", Color("#2c1908") if on else C_CREAM)
		cb.add_theme_stylebox_override("normal", _sb(Color("#d8b072") if on else Color("#7d5230"), C_ACCENT if on else C_WOOD_DARK, 2, 5, 4))
		cb.add_theme_stylebox_override("hover", _sb(Color("#d8b072"), C_ACCENT, 2, 5, 4))
		cb.add_theme_stylebox_override("pressed", _sb(Color("#c19a63"), C_WOOD_DARK, 2, 5, 4))
		cb.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
		cb.pressed.connect(func():
			sel_cat = c.id
			var lst := _build_in_cat(sel_cat)
			var found := false
			for x in lst:
				if x.id == sel_build: found = true
			if not found and lst.size() > 0:
				sel_build = lst[0].id
			refresh_build_sheet())
		cat_row.add_child(cb)
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 5)
	grid.add_theme_constant_override("v_separation", 5)
	build_tabs.add_child(grid)
	for bb in _build_in_cat(sel_cat):
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(60, 60)
		btn.add_theme_stylebox_override("normal", _sbt("slot_frame", 26, 26, 26, 26, 3, Color(1.22, 1.12, 0.85) if bb.id == sel_build else Color(0.92, 0.92, 0.92)))
		btn.add_theme_stylebox_override("hover", _sbt("slot_frame", 26, 26, 26, 26, 3, Color(1.22, 1.12, 0.85)))
		btn.add_theme_stylebox_override("pressed", _sbt("slot_frame", 26, 26, 26, 26, 3))
		btn.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
		var ic := _icon_rect(bb.id, 44)
		ic.position = Vector2(8, 8)
		btn.add_child(ic)
		btn.pressed.connect(func(): game.on_build_select(bb.id))
		grid.add_child(btn)
	# ---- 底部放置条
	_clear(placing_info)
	placing_info.add_child(_icon_rect(cur.id, 44))
	var pv := VBoxContainer.new()
	pv.add_child(_label(cur.name, 16, C_CREAM))
	var cost_txt := ""
	for mid in cur.cost.keys():
		cost_txt += "%s %d/%d  " % [G.ITEMS[mid].name, int(g.inv.get(mid, 0)), int(cur.cost[mid])]
	pv.add_child(_label(cost_txt, 11, Color(0.95, 0.88, 0.75, 0.9)))
	placing_info.add_child(pv)
	var sp := Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	placing_info.add_child(sp)
	placing_info.add_child(_button("旋转", func(): game.rotate_build(), 15, Vector2(62, 44)))
	var bplace := _button("敲击/放置", func(): game.on_place(), 16, Vector2(110, 44))
	bplace.add_theme_stylebox_override("normal", _sb(Color("#5fa64a"), Color("#2f5a22"), 2, 5, 6))
	placing_info.add_child(bplace)
	placing_info.add_child(_button("取消", func(): game.cancel_build(), 15, Vector2(62, 44)))

func set_build_ui(show_sheet: bool, placing: bool) -> void:
	build_root.visible = show_sheet or placing
	build_root.get_child(0).visible = show_sheet
	placing_bar.visible = placing
	if show_sheet or placing:
		refresh_build_sheet()

# ------------------------------------------------------------ 暂停 / 帮助 / 死亡 / 主菜单
func _build_pause() -> void:
	var mm := _modal(0.55)
	pause_modal = mm[0]
	var p := _tex_panel("menu_bg", 16)
	p.custom_minimum_size = Vector2(320, 0)
	mm[1].add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	p.add_child(v)
	var t := _label("暂停", 28, C_CREAM)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	v.add_child(_button("继续游戏", func(): game.toggle_pause(), 20, Vector2(0, 50)))
	v.add_child(_button("操作帮助", func(): pause_modal.visible = false; help_modal.visible = true, 20, Vector2(0, 50)))
	v.add_child(_button("保存并回主菜单", func(): game.save_game(); pause_modal.visible = false; game.back_to_menu(), 20, Vector2(0, 50)))
	v.add_child(_button("重新开始", func(): pause_modal.visible = false; game.start_new_game(), 20, Vector2(0, 50)))

func _build_help() -> void:
	var mm := _modal(0.6)
	help_modal = mm[0]
	var p := _tex_panel("menu_bg", 16)
	p.custom_minimum_size = Vector2(560, 0)
	mm[1].add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	p.add_child(v)
	var t := _label("操作帮助", 24, C_CREAM)
	v.add_child(t)
	var txt := "· WASD / 左下摇杆 移动，鼠标 / 右侧拖动 转动视角\n· 左键 / 「使用」键 使用当前工具（抛钩、钓鱼、刺鲨、放置建筑）\n· E / 「互动」键 与净水器、烤架、收集网、储物箱、种植盆互动（添燃料、取水、放食物、收物资、开关木门）
· 建造：选建筑锤后点右侧「结构 / 设施」里的蓝图 → 对准木筏左键放半透明蓝图 → 再左键敲击若干次（每下扣一份材料）完工；R 旋转屋顶，右键取消；建好后切石斧对准结构点击「使用」拆除并返还材料，石斧也能砍岛上的棕榈树\n· B / Tab / 「背包」 打开制作与背包；点击食物可直接食用\n· 1-4 / 点快捷栏 切换已拥有的工具\n· 岛上长着 Raft 原版的芒果树、香蕉丛、菠萝、西瓜、土豆、甜菜根：走上去对准它按 E 采摘，采完约 45 秒会重新长出来\n· 航行：E 升降船帆、E 掌舵后 A/D（或摇杆左右）转向、E 抛锚/起锚；小岛在世界里固定不动（Raft 原版真实地形：沙滩、岩壁、草坡高低起伏），顺洋流或张帆驶向它；开到岛旁边或冲上沙滩就能直接走上岛（木筏是真实刚体，不会被系统接管）；走出木筏边缘即可下海游泳，游回边缘自动爬上去\n· 净水器与烤架都要烧木板/棕榈叶当燃料；收集网会自动收集漂过的物资\n· 鲨鱼会啃木筏，拿木矛在它靠近时刺它；木筏地基被啃 3 次会散架"
	var body := _label(txt, 15, Color(0.96, 0.9, 0.78))
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.custom_minimum_size = Vector2(520, 0)
	v.add_child(body)
	v.add_child(_button("返回", func(): help_modal.visible = false; if game.state == "playing": pause_modal.visible = true else: menu_modal.visible = true, 18, Vector2(0, 46)))
	help_modal.visible = false

func _build_dead() -> void:
	var mm := _modal(0.68)
	dead_modal = mm[0]
	var p := _tex_panel("menu_bg", 18)
	p.custom_minimum_size = Vector2(340, 0)
	mm[1].add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	p.add_child(v)
	var t := _label("你倒下了……", 28, C_CREAM)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	var s := _label("木筏还在，喝点水、吃点东西重新站起来。", 14, Color(0.95, 0.88, 0.78))
	s.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(s)
	v.add_child(_button("重新醒来", func(): dead_modal.visible = false; game.respawn(), 20, Vector2(0, 50)))

func _build_menu() -> void:
	var mm := _modal(0.25)
	menu_modal = mm[0]
	var bgtex := _tex("splash")
	if bgtex != null:
		var bg := TextureRect.new()
		bg.texture = bgtex
		bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		_full_rect(bg)
		bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		menu_modal.add_child(bg)
		menu_modal.move_child(bg, 1)
	var p := _tex_panel("menu_bg", 22)
	p.custom_minimum_size = Vector2(430, 0)
	mm[1].add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	p.add_child(v)
	var logotex := _tex("raft_logo")
	if logotex != null:
		var lg := TextureRect.new()
		lg.texture = logotex
		lg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		lg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		lg.custom_minimum_size = Vector2(0, 124)
		lg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		v.add_child(lg)
	var t := _label("浮筏余生", 46, C_CREAM, 8)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	var sub := _label("Raft 同人 · 3D 海上生存（Godot 4 开源引擎）", 14, Color(0.95, 0.88, 0.75, 0.9))
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(sub)
	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0, 12)
	v.add_child(gap)
	v.add_child(_button("新游戏", func(): game.start_new_game(), 22, Vector2(0, 56)))
	btn_continue = _button("继续游戏", func(): game.continue_game(), 22, Vector2(0, 56))
	v.add_child(btn_continue)
	v.add_child(_button("操作帮助", func(): help_modal.visible = true, 18, Vector2(0, 46)))
	var foot := _label("一根钩爪、一块木筏，在无尽之海上活下去。", 12, Color(0.95, 0.88, 0.75, 0.7))
	foot.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(foot)

func show_menu(has_save: bool) -> void:
	hide_all_modals()
	menu_modal.visible = true
	btn_continue.disabled = not has_save
	hud.visible = false

func hide_all_modals() -> void:
	menu_modal.visible = false
	pause_modal.visible = false
	help_modal.visible = false
	dead_modal.visible = false
	craft_modal.visible = false
	if storage_modal: storage_modal.visible = false
	build_root.visible = false
	if hud: hud.visible = true

func open_pause() -> void:
	pause_modal.visible = true

func close_pause() -> void:
	pause_modal.visible = false

func open_dead() -> void:
	dead_modal.visible = true

func is_modal_open() -> bool:
	return menu_modal.visible or pause_modal.visible or help_modal.visible or dead_modal.visible or craft_modal.visible or (storage_modal != null and storage_modal.visible)

func any_overlay() -> bool:
	return is_modal_open()
