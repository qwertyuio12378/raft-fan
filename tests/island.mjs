import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push('[error] ' + m.text()); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
await page.goto(`file://${join(root, 'index.html')}?fixedres=1&notouch=1`);
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
await page.evaluate(() => { localStorage.removeItem('raft_fan_save_v1'); window.__RAFT.onNewGame(); });
await page.waitForTimeout(400);
const res = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const out = {};
  g.shark.timer = 1e9;
  g.islandTimer = 0.02; g.islandSpawnedOnce = false; step(3);
  const isl = g.island;
  isl.z = -(isl.R * 0.88 + 4); isl.x = 0; isl.docked = true; isl.laneX = 15; g.docked = true;
  step(60 * 5);
  out.dockInfo = { x: +isl.x.toFixed(2), z: +isl.z.toFixed(2), target: +isl.dockTargetZ.toFixed(2) };
  // 从木筏往前走，跨过窄缝走上小岛
  g.player.x = 0.2; g.player.z = 0.8; g.player.yaw = 0; g.player.feetY = 0.34;
  g.moveInput.y = 1; g.moveInput.x = 0;
  let f = 0, onIsland = false;
  while (f < 60 * 4) {
    g.update(1 / 60); f++;
    if (g.supportAt(g.player.x, g.player.z) > 0.05) { onIsland = true; break; }
  }
  g.moveInput.y = 0;
  out.walk = { onIsland, seconds: +(f / 60).toFixed(1), z: +g.player.z.toFixed(2), feetY: +g.player.feetY.toFixed(2) };
  step(30); out.feetYAfterSettle = +g.player.feetY.toFixed(2);

  // 砍树
  const tr = isl.trees[0];
  const wx = isl.x + tr.x, wz = isl.z + tr.z;
  g.player.x = wx + 1.2; g.player.z = wz + 1.2; g.player.feetY = isl.heightAt(g.player.x - isl.x, g.player.z - isl.z);
  R.aimAt(wx, g.player.feetY + 1.2, wz); g.update(1 / 60);
  out.treeTarget = g.target ? g.target.label : null;
  const invBefore = { ...g.inventory };
  let hits = 0;
  for (let k = 0; k < 8 && !tr.dead; k++) { R.aimAt(wx, g.player.feetY + 1.2, wz); g.update(1 / 60); g.interact(); hits++; step(25); }
  out.tree = { hits, dead: !!tr.dead, woodGain: (g.inventory.plank || 0) - (invBefore.plank || 0), leafGain: (g.inventory.palm_leaf || 0) - (invBefore.palm_leaf || 0), coconutGain: (g.inventory.coconut || 0) - (invBefore.coconut || 0), falling: g.falling.length };
  step(90);
  out.fallingAfter = g.falling.length;
  // 采岩石
  const rk = isl.rocks[0];
  if (rk) {
    const rx = isl.x + rk.x, rz = isl.z + rk.z;
    g.player.x = rx + 1.0; g.player.z = rz + 1.0; g.player.feetY = isl.heightAt(g.player.x - isl.x, g.player.z - isl.z);
    const s0 = g.count('stone');
    let rh = 0;
    for (let k = 0; k < 8 && !rk.dead; k++) { R.aimAt(rx, g.player.feetY + 0.4, rz); g.update(1 / 60); if (g.target && g.target.label.includes('开采')) g.interact(); rh++; step(12); }
    out.rock = { hits: rh, dead: !!rk.dead, stoneGain: g.count('stone') - s0 };
  }
  // 果丛
  for (const pl of isl.plants) {
    const px = isl.x + pl.x, pz = isl.z + pl.z;
    g.player.x = px + 0.8; g.player.z = pz + 0.8; g.player.feetY = isl.heightAt(g.player.x - isl.x, g.player.z - isl.z);
    R.aimAt(px, g.player.feetY + 0.2, pz); g.update(1 / 60);
    const label = g.target ? g.target.label : null;
    g.interact(); step(10);
    out['plant_' + pl.fruitType] = { label, picked: !!pl.picked };
  }
  // 物资箱
  if (isl.crate) {
    const cx = isl.x + isl.crate.x, cz = isl.z + isl.crate.z;
    g.moveInput.x = 0; g.moveInput.y = 0;
    let near = null;
    // 找一个可站立的岸上位置靠近箱子
    for (let a = 0; a < 12; a++) {
      const ang = a / 12 * 6.28;
      const tx = cx + Math.cos(ang) * 1.3, tz = cz + Math.sin(ang) * 1.3;
      const h = isl.heightAt(tx - isl.x, tz - isl.z);
      if (h > 0.05 && !g.blockedAt(tx, tz)) { near = [tx, tz, h]; break; }
    }
    out.crateNear = !!near;
    if (near) {
      g.player.x = near[0]; g.player.z = near[1]; g.player.feetY = near[2];
      R.aimAt(cx, near[2] + 0.25, cz); g.update(1 / 60);
      out.crateLabel = g.target ? g.target.label : null;
      g.interact(); step(10);
      out.crateOpened = !!(isl.crate && isl.crate.opened);
      out.invAfterCrate = { ...g.inventory };
    }
    // 截图：站在岛上看木筏
    g.player.x = isl.x + 0.5; g.player.z = isl.z + isl.R * 0.62; g.player.feetY = isl.heightAt(0.5, isl.R * 0.62);
    g.player.yaw = Math.PI; g.player.pitch = 0.0; g.update(1 / 60);
  }
  out.stats = { ...g.stats };
  return out;
});
console.log(JSON.stringify(res, null, 1));
console.log('LOGS:', logs.length ? '\n' + logs.join('\n') : 'none');
await page.waitForTimeout(600);
await page.screenshot({ path: join(root, 'shots', 'island_01_lookback.png') });
await browser.close();
