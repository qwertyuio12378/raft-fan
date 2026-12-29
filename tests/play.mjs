import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const query = process.argv[2] || 'fixedres=1&notouch=1';
const browser = await chromium.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(`[error] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
await page.goto(`file://${join(root, 'index.html')}?${query}`);
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready, null, { timeout: 30000 });
await page.evaluate(() => localStorage.removeItem('raft_fan_save_v1'));
await page.waitForTimeout(300);
await page.click('#btnNewGame');
await page.waitForTimeout(1200);
const shot = (n) => page.screenshot({ path: join(root, 'shots', n + '.png') });
const results = {};

// 1. 抛钩打捞
results.hook = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const list = g.debrisList.filter((d) => !d.claimed).sort((a, b) => (Math.hypot(a.x - g.player.x, a.z - g.player.z) - Math.hypot(b.x - g.player.x, b.z - g.player.z)));
  const d = list[0];
  R.aimAt(d.x, 0.1, d.z);
  g.update(1 / 60);
  g.primaryAction();
  const s0 = g.hook.state, tgt = g.hook.target ? [g.hook.target.x, g.hook.target.z] : null, dt = [d.x, d.z];
  step(240);
  return { s0, tgt, dt, s1: g.hook.state, pickups: g.stats.pickups, inv: { ...g.inventory } };
});
await shot('play_01_hook');

// 2. 建造地基 + 设施
results.build = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  g.give('plank', 30, true); g.give('palm_leaf', 20, true); g.give('plastic', 10, true); g.give('scrap', 10, true); g.give('stone', 10, true);
  g.player.x = 0.4; g.player.z = 0.4; g.player.yaw = 0; g.player.pitch = -0.1;
  g.setTool('hammer');
  g.setBuildMode('foundation'); g.update(1 / 60);
  const c1 = g.buildCandidate ? { gx: g.buildCandidate.gx, gz: g.buildCandidate.gz } : null;
  const ok1 = g.tryPlaceBuild();
  const tilesAfterF = g.tiles.size;
  const log = { c1, ok1, tilesAfterF };
  const placeOn = (type, gx, gz) => {
    const t = [...g.tiles.values()].find((t) => t.gx === gx && t.gz === gz && !t.structure);
    if (!t) return { err: 'no tile', gx, gz };
    R.aimAt(t.x, 0.34, t.z); g.update(1 / 60);
    g.setBuildMode(type); g.update(1 / 60);
    const cand = g.buildCandidate ? [g.buildCandidate.gx, g.buildCandidate.gz] : null;
    // 如果候选不是目标地块，直接换角度再试
    let ok = false;
    if (cand && cand[0] === gx && cand[1] === gz) ok = g.tryPlaceBuild();
    return { type, cand, ok };
  };
  log.purifier = placeOn('purifier', 0, 0);
  log.grill = placeOn('grill', 1, 0);
  log.net = placeOn('net', 0, 1);
  log.structures = [...g.tiles.values()].filter((t) => t.structure).map((t) => t.structure.type + '@' + t.gx + ',' + t.gz);
  return log;
});
await shot('play_02_built');

// 3. 净水器 / 烤架 / 收集网
results.stations = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const byType = (ty) => { for (const t of g.tiles.values()) if (t.structure && t.structure.type === ty) return t.structure; return null; };
  const out = {};
  const pu = byType('purifier');
  if (pu) {
    out.fuelAdd = g.purifierAddFuel(pu);
    step(60 * 40);
    out.puState = { fuel: +pu.fuel.toFixed(1), progress: +pu.progress.toFixed(2), ready: pu.waterReady };
    out.collected = g.purifierCollect(pu);
    out.fresh_water = g.count('fresh_water');
  }
  const gr = byType('grill');
  if (gr) {
    g.give('raw_fish', 2, true);
    out.gFuel = g.grillAddFuel(gr);
    out.gPut = g.grillPut(gr, 'raw_fish');
    step(60 * 22);
    out.slot0 = gr.slots[0] ? { ...gr.slots[0], t: +gr.slots[0].t.toFixed(1) } : null;
    out.gTake = g.grillTake(gr, 0);
    out.cooked_fish = g.count('cooked_fish');
  }
  const net = byType('net');
  if (net) {
    net.stored.plank = 3; net.stored.plastic = 1;
    out.netCollect = g.netCollect(net);
    out.netBundle = net.mesh.userData.bundle.visible;
    out.plank = g.count('plank');
  }
  out.inv = { ...g.inventory };
  return out;
});

// 4. 钓鱼
results.fishing = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const out = {};
  g.give('palm_leaf', 4, true);
  out.rope = g.craft('rope');
  out.rod = g.craft('fishing_rod');
  out.tools = { ...g.tools };
  g.setTool('rod');
  // 面向开阔海面（-Z 方向）
  g.player.x = 0.4; g.player.z = 0.4; g.player.yaw = 0; g.player.pitch = -0.25;
  g.update(1 / 60);
  out.cast = g.castRod();
  let frames = 0;
  while (g.fishing.state !== 'bite' && frames < 60 * 15) { g.update(1 / 60); frames++; }
  out.biteAfter = +(frames / 60).toFixed(1);
  out.stateAtBite = g.fishing.state;
  out.catch = g.tryCatchFish();
  out.stateAfterCatch = g.fishing.state;
  step(60);
  out.stateFinal = g.fishing.state;
  out.fishCaught = g.stats.fishCaught;
  out.raw_fish = g.count('raw_fish');
  return out;
});
await page.evaluate(() => { const R = window.__RAFT, g = R.game; g.player.x = 0.4; g.player.z = 0.4; g.player.yaw = 0.6; g.player.pitch = -0.22; g.update(1 / 60); });
await page.waitForTimeout(400);
await shot('play_03_rod');

// 5. 鲨鱼袭击 + 木矛
results.shark = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const out = {};
  g.give('plank', 2, true); g.give('palm_leaf', 1, true);
  g.craft('spear');
  g.setTool('spear');
  g.shark.timer = 0.05; g.shark.radius = 9; g.shark.angle = 0;
  let f = 0, seen = new Set();
  while (f < 60 * 20 && g.shark.state !== 'bite') { g.update(1 / 60); f++; seen.add(g.shark.state); }
  out.approachAfter = +(f / 60).toFixed(1);
  out.state = g.shark.state; out.seen = [...seen];
  out.tile = g.shark.tile ? [g.shark.tile.gx, g.shark.tile.gz] : null;
  // 面向鲨鱼连捅 3 下
  let hits = 0;
  for (let k = 0; k < 3; k++) {
    R.aimAt(g.shark.pos.x, 0.4, g.shark.pos.z); g.update(1 / 60);
    const hp0 = g.shark.hp; g.spear.cooldown = 0; g.thrustSpear();
    if (g.shark.hp < hp0) hits++;
    step(8);
  }
  out.hits = hits; out.sharkState = g.shark.state; out.hp = g.shark.hp; out.stats = { ...g.stats };
  out.raw_shark = g.count('raw_shark');
  return out;
});
await shot('play_04_spear');

// 6. 小岛
results.island = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const out = {};
  g.shark.timer = 1e9; g.shark.state = 'circle'; g.shark.pos.set(12, -1, 0);
  if (g.island) g.removeIsland();
  g.islandTimer = 0.05; g.islandSpawnedOnce = false;
  step(5);
  const isl = g.island;
  out.spawned = !!isl; if (!isl) return out;
  out.R = +isl.R.toFixed(1); out.z0 = +isl.z.toFixed(1);
  let f = 0;
  while (f < 60 * 80 && !g.dockPrompt) { g.update(1 / 60); f++; }
  out.waitForDock = +(f / 60).toFixed(1); out.dockPrompt = g.dockPrompt; out.z1 = +isl.z.toFixed(1);
  g.toggleDock(); out.docked = g.docked;
  step(60 * 6);
  out.zDock = +isl.z.toFixed(1); out.dockTargetZ = +isl.dockTargetZ.toFixed(1);
  out.dockPrompt2 = g.dockPrompt;
  return out;
});
// 摄像机看向小岛
await page.evaluate(() => { const R = window.__RAFT, g = R.game; const isl = g.island; if (isl) { g.player.pitch = 0.02; R.aimAt(isl.x, 1.5, isl.z); g.update(1 / 60); } });
await page.waitForTimeout(600);
await shot('play_05_island');

// 7. 存档 / 读档
results.save = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const before = { day: g.day, tiles: g.tiles.size, inv: { ...g.inventory }, tools: { ...g.tools }, structures: [...g.tiles.values()].filter((t) => t.structure).map((t) => t.structure.type).sort().join(','), stats: { ...g.stats } };
  g.save();
  const raw = localStorage.getItem('raft_fan_save_v1');
  const ok = g.loadGame();
  const after = { day: g.day, tiles: g.tiles.size, inv: { ...g.inventory }, tools: { ...g.tools }, structures: [...g.tiles.values()].filter((t) => t.structure).map((t) => t.structure.type).sort().join(','), stats: { ...g.stats } };
  return { hasSave: !!raw, size: raw ? raw.length : 0, ok, equal: JSON.stringify(before) === JSON.stringify(after), before, after };
});

// 8. 暂停界面 + 制作弹窗 + 操作说明
await page.click('#btnPause').catch(() => {});
await page.waitForTimeout(400);
await shot('play_06_pause');
results.pauseUI = await page.evaluate(() => ({ pauseVisible: !document.getElementById('pause').classList.contains('hidden'), state: window.__RAFT.game.state }));
await page.evaluate(() => document.getElementById('btnPauseHelp').click());
await page.waitForTimeout(300);
await shot('play_07_help');
await page.evaluate(() => { const R = window.__RAFT; R.ui.closeModal(); R.onResume(); });
await page.waitForTimeout(200);
await page.click('#btnCraft').catch(() => {});
await page.waitForTimeout(400);
await shot('play_08_craft');
results.craftUI = await page.evaluate(() => ({ modalOpen: !document.getElementById('modal').classList.contains('hidden'), html: document.getElementById('modalCard').innerText.slice(0, 120) }));

console.log(JSON.stringify(results, null, 1));
console.log('LOGS:', logs.length ? '\n' + logs.slice(0, 20).join('\n') : 'none');
await browser.close();
