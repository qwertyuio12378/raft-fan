import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(`[error] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(`file://${join(root, 'index.html')}?fixedres=1&notouch=1`);
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
await page.evaluate(() => { localStorage.removeItem('raft_fan_save_v1'); window.__RAFT.onNewGame(); });
const shot = (n, wait = 500) => page.waitForTimeout(wait).then(() => page.screenshot({ path: join(root, 'shots', n + '.png') }));
const cam = (f) => page.evaluate((f) => { window.__RAFT.freeCam = f; }, f);

// 搭建一个完整木筏场景（纯视觉验收）
await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  g.give('plank', 99, true); g.give('palm_leaf', 40, true); g.give('plastic', 20, true); g.give('scrap', 20, true); g.give('stone', 20, true); g.give('raw_fish', 3, true); g.give('potato', 2, true);
  // 扩成 3x4 的筏子
  const coords = [[2,0],[0,2],[2,2],[-1,0],[-1,1],[-1,2],[1,2],[2,1]];
  for (const [gx,gz] of coords) g.addTile(gx, gz, 0, (gx*7+gz*3)%4);
  const put = (type, gx, gz, idx=0) => { const t=[...g.tiles.values()].find(t=>t.gx===gx&&t.gz===gz); if(t) g.placeStructure(t, type); return t; };
  const tp = put('purifier', 0, 0); const tg = put('grill', 2, 0); const tn = put('net', 1, 2);
  // 点燃并放下食物
  g.purifierAddFuel(tp.structure); g.purifierAddFuel(tp.structure);
  g.grillAddFuel(tg.structure); g.grillPut(tg.structure, 'raw_fish'); g.grillPut(tg.structure, 'potato');
  tn.structure.stored.plank = 2; tn.structure.mesh.userData.bundle.visible = true;
  // 让炉子进度有点样子
  for (let i = 0; i < 60 * 6; i++) g.update(1/60);
  g.purifierAddFuel(tp.structure);
  for (let i = 0; i < 60 * 14; i++) g.update(1/60);
  g.player.x = 0.2; g.player.z = 1.2; g.player.yaw = 0.15; g.player.pitch = -0.12;
  g.tod = 10.5 / 24 * 480; g.world.setTime(g.hours()); g.update(1/60);
});
// 测试里 20 秒模拟是无渲染的紧循环，会把 96 个粒子池一次性塞满；先把这些积压粒子一次性老化掉，避免截图里叠成白团
await page.evaluate(() => { const fx = window.__RAFT.game.fx; if (fx) fx.update(6); });
// 俯视全景（正午）
await cam([8.5, 5.2, 8.5, 0.2, 0.5, -0.6, 55]); await shot('beauty_01_raft_noon', 900);
// 设施近景
await cam([2.6, 2.0, 1.9, 0.6, 0.75, -1.1, 55]); await shot('beauty_02_structures', 700);
// 设施从左前再看一眼（净水器正面）
await cam([-2.6, 1.9, 1.6, -1, 0.7, -1, 55]); await shot('beauty_03_purifier', 700);
// 黄金时刻（落日）
await page.evaluate(() => { const g = window.__RAFT.game; g.tod = 17.35 / 24 * 480; g.world.setTime(g.hours()); g.update(1/60); });
await cam([9, 3.2, 6.5, 0.2, 1.0, -0.6, 60]); await shot('beauty_04_golden', 900);
// 夜战（月光）
await page.evaluate(() => { const g = window.__RAFT.game; g.tod = 22 / 24 * 480; g.world.setTime(g.hours()); g.update(1/60); });
await cam([8, 4.2, 7.5, 0.2, 0.8, -0.8, 60]); await shot('beauty_05_night', 900);
// 恢复白天，第一人称工具检查
await page.evaluate(() => { const g = window.__RAFT.game; g.tod = 11 / 24 * 480; g.world.setTime(g.hours()); window.__RAFT.freeCam = null; g.player.x = 0.4; g.player.z = 1.6; g.player.yaw = 0.25; g.player.pitch = -0.16; g.setTool('hook'); for (let i=0;i<5;i++) g.update(1/60); });
await shot('beauty_06_tool_hook', 600);
await page.evaluate(() => { const g = window.__RAFT.game; g.tools.rod = true; g.setTool('rod'); for (let i=0;i<5;i++) g.update(1/60); });
await shot('beauty_07_tool_rod', 500);
await page.evaluate(() => { const g = window.__RAFT.game; g.tools.spear = true; g.setTool('spear'); for (let i=0;i<5;i++) g.update(1/60); });
await shot('beauty_08_tool_spear', 500);
await page.evaluate(() => { const g = window.__RAFT.game; g.setTool('hammer'); for (let i=0;i<5;i++) g.update(1/60); });
await shot('beauty_09_tool_hammer', 500);

// 小岛：沿侧航道经过时不穿木筏
await page.evaluate(() => {
  const R = window.__RAFT, g = R.game; const THREE_ = null;
  if (g.island) g.removeIsland();
  g.shark.timer = 1e9; g.islandTimer = 0.05; g.islandSpawnedOnce = false;
  for (let i = 0; i < 5; i++) g.update(1/60);
  const isl = g.island;
  isl.z = -6; // 直接放在木筏旁边观察航道通过
  g.update(1/60);
  window.__RAFT.freeCam = [9, 6.5, 11, isl.x * 0.8, 0.5, -7, 55];
});
await shot('beauty_10_island_lane', 800);
// 停靠到木筏正前方
await page.evaluate(() => {
  const g = window.__RAFT.game; const isl = g.island;
  isl.z = -(isl.R * 0.88 + 4); isl.docked = true; g.docked = true;
  for (let i = 0; i < 60 * 6; i++) g.update(1/60);
  window.__RAFT.freeCam = [7.5, 3.6, 9.5, 0, 0.9, -6, 60];
});
await shot('beauty_11_island_docked', 900);
// 登岛视角（岛上看向木筏）
await page.evaluate(() => {
  const g = window.__RAFT.game; const isl = g.island;
  window.__RAFT.freeCam = null;
  const lx = 2.2, lz = -1.8; // 岛上的局部坐标
  g.player.x = isl.x + lx; g.player.z = isl.z + lz;
  g.player.feetY = isl.heightAt(lx, lz);
  g.player.yaw = Math.PI; g.player.pitch = -0.05; g.setTool('hammer'); g.update(1/60);
});
await shot('beauty_12_on_island', 700);
console.log('LOGS:', logs.length ? logs.join('\n') : 'none');
await browser.close();
