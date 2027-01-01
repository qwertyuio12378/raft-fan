# 物品 / 工具 / 配方 / 建筑 数据表（单一数据源，名称与配方对齐 Raft 原版）
extends RefCounted

const ITEMS := {
	# ---------------- 材料
	"plank": {"name": "木板", "desc": "建造木筏和设施的基础材料，也能当燃料。"},
	"plastic": {"name": "塑料", "desc": "海里漂来的塑料制品，可以扩建地基。"},
	"palm_leaf": {"name": "棕榈叶", "desc": "可以编成绳子，也能当燃料。"},
	"scrap": {"name": "废金属", "desc": "锈蚀的金属碎片，可以敲成钉子。"},
	"stone": {"name": "石头", "desc": "火堆和烤架用石头围起来。"},
	"rope": {"name": "绳子", "desc": "把棕榈叶编成绳子。"},
	"nail": {"name": "钉子", "desc": "废金属敲成的钉子，木柱、木门和收集网都要用。"},
	"seaweed": {"name": "海草", "desc": "海里捞到的海草，可以熬成藤蔓胶。"},
	"vine_goo": {"name": "藤蔓胶", "desc": "海草熬成的黏胶，用来粘合种植盆。"},
	# ---------------- 生食 / 水果
	"raw_fish": {"name": "生鲱鱼", "desc": "生的鲱鱼，烤熟再吃。", "food": 6},
	"raw_pomfret": {"name": "生鲳鱼", "desc": "生的鲳鱼，烤熟再吃。", "food": 8},
	"raw_tilapia": {"name": "生罗非鱼", "desc": "生的罗非鱼，烤熟再吃。", "food": 8},
	"raw_mackerel": {"name": "生鲭鱼", "desc": "生的鲭鱼，烤熟再吃。", "food": 8},
	"raw_salmon": {"name": "生三文鱼", "desc": "生的三文鱼，烤熟再吃。", "food": 10},
	"raw_shark": {"name": "生鲨鱼肉", "desc": "鲨鱼肉，烤熟再吃。", "food": 8},
	"potato": {"name": "土豆", "desc": "可以生吃，烤熟更好；也能种进种植盆。", "food": 10},
	"beet": {"name": "甜菜根", "desc": "岛上挖的甜菜；也能种进种植盆。", "food": 10},
	"mango": {"name": "芒果", "desc": "多汁的水果。", "food": 22, "water": 8},
	"coconut": {"name": "椰子", "desc": "既解渴又顶饿。", "food": 10, "water": 20},
	"watermelon": {"name": "西瓜", "desc": "又沙又甜，解渴顶饿；也能种进种植盆。", "food": 14, "water": 16},
	"pineapple": {"name": "菠萝", "desc": "酸甜多汁；也能种进种植盆。", "food": 18, "water": 10},
	"banana": {"name": "香蕉", "desc": "岛上摘的香蕉。", "food": 16},
	"strawberry": {"name": "草莓", "desc": "酸甜的草莓；也能种进种植盆。", "food": 10, "water": 4},
	# ---------------- 熟食
	"cooked_fish": {"name": "烤鲱鱼", "desc": "烤熟的鲱鱼，回复饱食。", "food": 32},
	"cooked_pomfret": {"name": "烤鲳鱼", "desc": "烤熟的鲳鱼。", "food": 34},
	"cooked_tilapia": {"name": "烤罗非鱼", "desc": "烤熟的罗非鱼。", "food": 34},
	"cooked_mackerel": {"name": "烤鲭鱼", "desc": "烤熟的鲭鱼。", "food": 34},
	"cooked_salmon": {"name": "烤三文鱼", "desc": "烤熟的三文鱼。", "food": 38},
	"cooked_shark": {"name": "烤鲨鱼肉", "desc": "大块烤肉，非常顶饿。", "food": 48},
	"cooked_potato": {"name": "烤土豆", "desc": "香软的烤土豆。", "food": 26},
	"cooked_beet": {"name": "烤甜菜根", "desc": "烤熟的甜菜。", "food": 26},
	"fresh_water": {"name": "淡水", "desc": "净化后的淡水，解渴。", "water": 38},
	# ---------------- 工具 / 设施（展示名）
	"hook": {"name": "钩子", "desc": "抛钩打捞海上的漂流物。"},
	"rod": {"name": "钓鱼竿", "desc": "钓海里的鱼。"},
	"spear": {"name": "木矛", "desc": "刺退鲨鱼。"},
	"hammer": {"name": "建筑锤", "desc": "放置蓝图、敲击施工，建造木筏和设施。"},
	"axe": {"name": "石斧", "desc": "砍岛上的树，也能拆除建好的结构。"},
	"purifier": {"name": "简易净水器", "desc": "净化海水，产出淡水。"},
	"grill": {"name": "简易烤架", "desc": "石头围成的烤架，烤熟食物。"},
	"net": {"name": "收集网", "desc": "放在木筏边缘，自动收集漂来的物资。"},
	"storage": {"name": "储物箱", "desc": "存放物品的小箱子（8 格）。"},
	"cropplot": {"name": "种植盆", "desc": "种下作物，长熟后收获。"},
	# ---------------- 建筑结构
	"foundation": {"name": "地基", "desc": "扩建木筏的基础地块。"},
	"floor": {"name": "木地板", "desc": "铺在墙或柱子上方，作为二层地板。"},
	"wall_wood": {"name": "木制墙", "desc": "架在木筏边缘，围出房间。"},
	"wall_thatch": {"name": "茅草墙", "desc": "木板加棕榈叶搭成的墙。"},
	"window_wood": {"name": "木窗", "desc": "带窗洞的木墙。"},
	"door_wood": {"name": "木制门", "desc": "按 E 开关的木门。"},
	"pillar_wood": {"name": "木头柱子", "desc": "立在木筏转角，支撑上层地板与屋顶。"},
	"roof_wood": {"name": "木制屋顶", "desc": "盖在墙顶遮风挡雨（建造时按 R 旋转）。"},
	"roof_thatch": {"name": "茅草屋顶", "desc": "木板加棕榈叶的屋顶（建造时按 R 旋转）。"},
}

const TOOLS := [
	{"id": "hook", "name": "钩子", "hint": "抛钩打捞海上的漂流物"},
	{"id": "rod", "name": "钓鱼竿", "hint": "钓海里的鱼"},
	{"id": "spear", "name": "木矛", "hint": "刺退鲨鱼"},
	{"id": "hammer", "name": "建筑锤", "hint": "选蓝图 → 放蓝图 → 敲击施工"},
	{"id": "axe", "name": "石斧", "hint": "砍树 / 拆除建好的结构"},
]

# 工具类配方（工具做一次永久拥有）
const RECIPES := [
	{"id": "rope", "out": {"rope": 1}, "cost": {"palm_leaf": 2}, "desc": "2 片棕榈叶编成 1 根绳子。"},
	{"id": "nail", "out": {"nail": 3}, "cost": {"scrap": 2}, "desc": "2 块废金属敲成 3 根钉子。"},
	{"id": "vine_goo", "out": {"vine_goo": 1}, "cost": {"seaweed": 2}, "desc": "2 份海草熬成 1 份藤蔓胶。"},
	{"id": "rod", "out": {"rod": 1}, "tool": "rod", "cost": {"rope": 2, "plank": 2}, "desc": "用绳子和木板做一根鱼竿。"},
	{"id": "spear", "out": {"spear": 1}, "tool": "spear", "cost": {"plank": 2, "scrap": 1}, "desc": "削尖木头、绑上废铁，用来驱赶鲨鱼。"},
	{"id": "axe", "out": {"axe": 1}, "tool": "axe", "cost": {"plank": 2, "stone": 2, "rope": 2}, "desc": "木板绑上石头和绳子：砍树、拆结构。"},
	{"id": "hammer", "out": {"hammer": 1}, "tool": "hammer", "cost": {"plank": 4, "rope": 2}, "desc": "4 块木板 + 2 根绳子做的建筑锤（出身自带）。"},
]

# 建筑锤可建造的蓝图：kind = foundation(地基) / edge(墙) / corner(柱子) / top(地板·屋顶) / facility(设施)
const CATS := [
	{"id": "struct", "name": "结构"},
	{"id": "facility", "name": "设施"},
]

const BUILDS := [
	# ---------------- 结构
	{"id": "foundation", "name": "地基", "cat": "struct", "kind": "foundation", "desc": "扩建木筏的基础地块。", "cost": {"plank": 2, "plastic": 2}, "hits": 2},
	{"id": "wall_wood", "name": "木制墙", "cat": "struct", "kind": "edge", "desc": "架在木筏边缘，围出房间。", "cost": {"plank": 4}, "hits": 3},
	{"id": "wall_thatch", "name": "茅草墙", "cat": "struct", "kind": "edge", "desc": "木板加棕榈叶搭成的墙。", "cost": {"plank": 2, "palm_leaf": 3}, "hits": 2},
	{"id": "window_wood", "name": "木窗", "cat": "struct", "kind": "edge", "desc": "带窗洞的木墙。", "cost": {"plank": 3}, "hits": 3},
	{"id": "door_wood", "name": "木制门", "cat": "struct", "kind": "edge", "desc": "按 E 开关的木门。", "cost": {"plank": 4, "nail": 3}, "hits": 3},
	{"id": "pillar_wood", "name": "木头柱子", "cat": "struct", "kind": "corner", "desc": "立在木筏转角，支撑上层地板与屋顶。", "cost": {"plank": 2, "nail": 2}, "hits": 2},
	{"id": "floor", "name": "木地板", "cat": "struct", "kind": "top", "desc": "铺在墙或柱子上方，作为二层地板。", "cost": {"plank": 4}, "hits": 3},
	{"id": "roof_wood", "name": "木制屋顶", "cat": "struct", "kind": "top", "desc": "盖在墙顶遮风挡雨（按 R 旋转）。", "cost": {"plank": 4}, "hits": 3},
	{"id": "roof_thatch", "name": "茅草屋顶", "cat": "struct", "kind": "top", "desc": "木板加棕榈叶的屋顶（按 R 旋转）。", "cost": {"plank": 2, "palm_leaf": 3}, "hits": 2},
	# ---------------- 设施
	{"id": "purifier", "name": "简易净水器", "cat": "facility", "kind": "facility", "desc": "塑料和木板搭成，烧木板净化海水。", "cost": {"plastic": 4, "plank": 4, "rope": 2}, "hits": 3},
	{"id": "grill", "name": "简易烤架", "cat": "facility", "kind": "facility", "desc": "石头围成的烤架，烤熟食物。", "cost": {"stone": 4, "plank": 2, "scrap": 1}, "hits": 3},
	{"id": "net", "name": "收集网", "cat": "facility", "kind": "facility", "desc": "放在木筏边缘，自动收集漂来的物资。", "cost": {"plank": 2, "rope": 2, "nail": 2}, "hits": 2},
	{"id": "storage", "name": "储物箱", "cat": "facility", "kind": "facility", "desc": "放在木筏上，按 E 打开存取物品（8 格）。", "cost": {"plastic": 8, "scrap": 1, "rope": 2}, "hits": 3},
	{"id": "cropplot", "name": "种植盆", "cat": "facility", "kind": "facility", "desc": "种下土豆/甜菜/西瓜/菠萝/草莓，长熟后按 E 收获。", "cost": {"plank": 8, "scrap": 2, "vine_goo": 2}, "hits": 3},
]

const COOK_MAP := {
	"raw_fish": "cooked_fish", "raw_pomfret": "cooked_pomfret", "raw_tilapia": "cooked_tilapia",
	"raw_mackerel": "cooked_mackerel", "raw_salmon": "cooked_salmon", "raw_shark": "cooked_shark",
	"potato": "cooked_potato", "beet": "cooked_beet",
}
const FUEL_ITEMS := ["plank", "palm_leaf"]
# 钓鱼产出（id, 权重）
const FISH_TABLE := [["raw_fish", 34], ["raw_pomfret", 22], ["raw_tilapia", 20], ["raw_mackerel", 14], ["raw_salmon", 10]]
# 岛上采摘产出
const ISLAND_LOOT := ["mango", "coconut", "potato", "beet", "watermelon", "pineapple", "banana", "strawberry"]
# 可以种进种植盆的作物
const PLANTABLE := ["potato", "beet", "watermelon", "pineapple", "strawberry"]

static func icon(name: String) -> Texture2D:
	var p := "res://assets/icons/%s.png" % name
	if ResourceLoader.exists(p):
		return load(p)
	return null
