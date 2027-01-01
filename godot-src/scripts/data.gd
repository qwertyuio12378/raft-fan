# 物品 / 工具 / 配方 / 建筑 数据表（单一数据源）
extends RefCounted

const ITEMS := {
	"plank": {"name": "木板", "desc": "建造木筏和设施的基础材料。"},
	"plastic": {"name": "塑料", "desc": "海里漂来的塑料制品，可做净水器。"},
	"palm_leaf": {"name": "棕榈叶", "desc": "可以编成绳子。"},
	"scrap": {"name": "废金属", "desc": "锈蚀的金属碎片。"},
	"stone": {"name": "石头", "desc": "火堆和烤架用石头围起来。"},
	"rope": {"name": "绳子", "desc": "把棕榈叶编成绳子。"},
	"raw_fish": {"name": "生鲱鱼", "desc": "生的鲱鱼，烤熟再吃。", "food": 6},
	"cooked_fish": {"name": "烤鲱鱼", "desc": "烤熟的鱼，回复饱食。", "food": 32},
	"potato": {"name": "土豆", "desc": "可以生吃，烤熟更好。", "food": 10},
	"cooked_potato": {"name": "烤土豆", "desc": "香软的烤土豆。", "food": 26},
	"beet": {"name": "甜菜根", "desc": "岛上挖的甜菜。", "food": 10},
	"cooked_beet": {"name": "烤甜菜根", "desc": "烤熟的甜菜。", "food": 26},
	"mango": {"name": "芒果", "desc": "多汁的水果。", "food": 22, "water": 8},
	"coconut": {"name": "椰子", "desc": "既解渴又顶饿。", "food": 10, "water": 20},
	"raw_shark": {"name": "生鲨鱼肉", "desc": "鲨鱼肉，烤熟再吃。", "food": 8},
	"cooked_shark": {"name": "烤鲨鱼肉", "desc": "大块烤肉，非常顶饿。", "food": 48},
	"fresh_water": {"name": "淡水", "desc": "净化后的淡水，解渴。", "water": 38},
	# 工具 / 建筑的展示名（制作列表与图标复用）
	"hook": {"name": "钩子", "desc": "抛钩打捞海上的漂流物。"},
	"rod": {"name": "钓鱼竿", "desc": "钓海里的鱼。"},
	"spear": {"name": "木矛", "desc": "刺退鲨鱼。"},
	"hammer": {"name": "建筑锤", "desc": "建造木筏和设施。"},
	"purifier": {"name": "简易净水器", "desc": "净化海水，产出淡水。"},
	"grill": {"name": "简易烤架", "desc": "石头围成的烤架，烤熟食物。"},
	"net": {"name": "收集网", "desc": "放在木筏边缘，自动收集漂来的物资。"},
	"foundation": {"name": "地基", "desc": "扩建木筏的基础地块。"},
}

const TOOLS := [
	{"id": "hook", "name": "钩子", "hint": "抛钩打捞海上的漂流物"},
	{"id": "rod", "name": "钓鱼竿", "hint": "钓海里的鱼"},
	{"id": "spear", "name": "木矛", "hint": "刺退鲨鱼"},
	{"id": "hammer", "name": "建筑锤", "hint": "建造木筏和设施"},
]

const RECIPES := [
	{"id": "rope", "out": {"rope": 1}, "cost": {"palm_leaf": 4}, "desc": "把棕榈叶编成绳子。"},
	{"id": "rod", "out": {"rod": 1}, "tool": "rod", "cost": {"rope": 2, "plank": 2}, "desc": "用绳子和木板做一根鱼竿。"},
	{"id": "spear", "out": {"spear": 1}, "tool": "spear", "cost": {"plank": 2, "scrap": 1}, "desc": "削尖木头、绑上废铁，用来驱赶鲨鱼。"},
	{"id": "purifier", "out": {"purifier": 1}, "cost": {"plastic": 4, "plank": 4, "rope": 2}, "desc": "净化海水，产出淡水。"},
	{"id": "grill", "out": {"grill": 1}, "cost": {"stone": 4, "plank": 2, "scrap": 1}, "desc": "烤熟食物。"},
	{"id": "net", "out": {"net": 1}, "cost": {"plank": 2, "rope": 2}, "desc": "自动收集漂来的物资。"},
]

const BUILDS := [
	{"id": "foundation", "name": "地基", "desc": "扩建木筏的基础地块。", "cost": {"plank": 2}},
	{"id": "net", "name": "收集网", "desc": "放在木筏边缘，自动收集漂来的物资。", "cost": {"plank": 2, "rope": 2}},
	{"id": "purifier", "name": "简易净水器", "desc": "用塑料和木板搭成，烧木板净化海水。", "cost": {"plastic": 4, "plank": 4, "rope": 2}},
	{"id": "grill", "name": "简易烤架", "desc": "石头围成的烤架，烤熟食物。", "cost": {"stone": 4, "plank": 2, "scrap": 1}},
]

const COOK_MAP := {"raw_fish": "cooked_fish", "potato": "cooked_potato", "beet": "cooked_beet", "raw_shark": "cooked_shark"}
const FUEL_ITEMS := ["plank", "palm_leaf"]

static func icon(name: String) -> Texture2D:
	var p := "res://assets/icons/%s.png" % name
	if ResourceLoader.exists(p):
		return load(p)
	return null
