// 浮筏余生 · Raft 同人自制版 —— 全局配置、物品表、配方与共享波动函数

export const TILE = 2.0;
export const DECK_Y = 0.34;
export const EYE = 1.62;
export const DAY_LENGTH = 480;          // 一整天 8 分钟
export const DRIFT_SPEED = 1.55;        // 海流速度 m/s
export const GAME_NAME = '浮筏余生';
export const VERSION = '1.5.0';

// 与水面着色器完全一致的四组波（顶点位移用；JS 侧用于漂浮物 / 钩爪落水判断）
export function waveHeight(x, z, t) {
  return (
    0.11 * Math.sin(x * 0.38 + z * 0.22 + t * 1.05) +
    0.075 * Math.sin(x * 0.17 - z * 0.47 + t * 0.85 + 1.3) +
    0.05 * Math.sin(x * 0.71 + z * 0.63 + t * 1.7 + 2.1) +
    0.03 * Math.sin(x * 1.3 - z * 1.05 + t * 2.4 + 0.6)
  );
}

// 物品表：kind = mat 材料 / food 食物
export const ITEMS = {
  plank: { name: '木板', icon: 'plank', kind: 'mat', desc: '木筏与工具的基础建材。' },
  plastic: { name: '塑料', icon: 'plastic', kind: 'mat', desc: '海面漂来的塑料，可做净水器。' },
  palm_leaf: { name: '棕榈叶', icon: 'palm_leaf', kind: 'mat', desc: '轻韧的叶片，可编绳、当燃料。' },
  scrap: { name: '废铁', icon: 'scrap', kind: 'mat', desc: '生锈的金属废料。' },
  stone: { name: '石头', icon: 'stone', kind: 'mat', desc: '小岛上捡来的石块。' },
  rope: { name: '绳子', icon: 'rope', kind: 'mat', desc: '用棕榈叶编成的结实的绳子。' },
  raw_fish: { name: '生鱼', icon: 'raw_fish', kind: 'food', food: { hunger: 6, health: -3 }, desc: '生吃不顶饱还伤身，最好烤熟。' },
  cooked_fish: { name: '烤鱼', icon: 'cooked_fish', kind: 'food', food: { hunger: 26, health: 5 }, desc: '外焦里嫩，回复饱食度。' },
  potato: { name: '土豆', icon: 'potato', kind: 'food', food: { hunger: 5 }, desc: '岛上挖到的生土豆。' },
  cooked_potato: { name: '烤土豆', icon: 'cooked_potato', kind: 'food', food: { hunger: 20, health: 2 }, desc: '热腾腾的烤土豆。' },
  beet: { name: '甜菜', icon: 'beet', kind: 'food', food: { hunger: 4, thirst: 4 }, desc: '带点甜味的根茎。' },
  cooked_beet: { name: '烤甜菜', icon: 'cooked_beet', kind: 'food', food: { hunger: 16, thirst: 4 }, desc: '烤熟后更甜更顶饱。' },
  mango: { name: '芒果', icon: 'mango', kind: 'food', food: { hunger: 14, thirst: 10 }, desc: '岛上的芒果，既能吃也能解渴。' },
  coconut: { name: '椰子', icon: 'coconut', kind: 'food', food: { hunger: 8, thirst: 20 }, desc: '敲开的椰子，汁水丰富。' },
  raw_shark: { name: '生鲨鱼肉', icon: 'raw_shark', kind: 'food', food: { hunger: 8, health: -6 }, desc: '鲨鱼的肉，生吃很危险。' },
  cooked_shark: { name: '烤鲨鱼肉', icon: 'cooked_shark', kind: 'food', food: { hunger: 38, health: 9 }, desc: '大块扎实的烤肉，非常顶饱。' },
  fresh_water: { name: '淡水', icon: 'fresh_water', kind: 'food', food: { thirst: 45 }, desc: '净水器净化出的淡水。' },
};

// 可烤食材 → 熟食
export const COOK_MAP = {
  raw_fish: 'cooked_fish',
  potato: 'cooked_potato',
  beet: 'cooked_beet',
  raw_shark: 'cooked_shark',
};

export const TOOLS = [
  { id: 'hook', name: '钩爪', icon: 'hook', desc: '对准海面漂浮物抛出，把物资拉回来。' },
  { id: 'rod', name: '鱼竿', icon: 'rod', desc: '对着海面抛竿钓鱼。' },
  { id: 'spear', name: '木矛', icon: 'spear', desc: '驱赶、击退正在啃咬木筏的鲨鱼。' },
  { id: 'hammer', name: '建造锤', icon: 'hammer', desc: '选择要建造的设施并放置到木筏上。' },
];

// 制作配方（工具与绳子）
export const RECIPES = [
  { id: 'rope', name: '绳子', icon: 'rope', out: { item: 'rope', count: 1 }, cost: { palm_leaf: 2 }, desc: '把棕榈叶编成绳子。' },
  { id: 'fishing_rod', name: '鱼竿', icon: 'rod', out: { tool: 'rod' }, cost: { plank: 2, palm_leaf: 3, rope: 1 }, desc: '可以对着海面钓鱼，补充食物。', unique: 'rod' },
  { id: 'spear', name: '木矛', icon: 'spear', out: { tool: 'spear' }, cost: { plank: 2, palm_leaf: 1 }, desc: '鲨鱼啃筏时把它捅跑。', unique: 'spear' },
];

// 可建造物（建造锤）
export const BUILDS = [
  { id: 'foundation', name: '木筏地基', icon: 'foundation', cost: { plank: 2 }, desc: '扩建木筏的基础地块。' },
  { id: 'net', name: '收集网', icon: 'net', cost: { plank: 3, palm_leaf: 2 }, desc: '自动拦截漂过的物资，靠近按 E 收取。', place: 'tile' },
  { id: 'purifier', name: '净水器', icon: 'purifier', cost: { plank: 2, plastic: 2, palm_leaf: 1 }, desc: '烧木板/棕榈叶，把海水净化成淡水。', place: 'tile' },
  { id: 'grill', name: '烤架', icon: 'grill', cost: { plank: 2, stone: 2, palm_leaf: 1 }, desc: '烤熟生食，生鱼和鲨鱼肉都靠它。', place: 'tile' },
];

export const DEBRIS_TABLE = {
  plank: { weight: 26, name: '木板', radius: 0.95 },
  plastic: { weight: 22, name: '塑料', radius: 0.85 },
  palm_leaf: { weight: 22, name: '棕榈叶', radius: 0.9 },
  scrap: { weight: 10, name: '废铁', radius: 0.8 },
  barrel: { weight: 12, name: '塑料桶', radius: 0.85 },
  crate: { weight: 8, name: '物资箱', radius: 0.85 },
};

export const SHARK = {
  circleMin: 8.5,
  circleMax: 12,
  firstAttack: 52,
  attackMin: 36,
  attackMax: 56,
  biteInterval: 1.55,
  bitesToBreak: 3,
};

export const PURIFIER = { cookTime: 36, fuelPerItem: 46, maxFuel: 92, maxReady: 2 };
export const GRILL = { slots: 3, cookTime: 20, burnTime: 26, fuelPerItem: 30, maxFuel: 90 };

export function formatTime(hours) {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
