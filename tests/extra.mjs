import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--hide-scrollbars'] });
const logs = [];

// ---------- A. 桌面：鲨鱼、修理、死亡复活、黄昏与岛屿画面 ----------
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') logs.push('[A error] ' + m.text()); });
page.on('pageerror', (e) => logs.push('[A pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
await page.goto(`file://${join(root, 'index.html')}?fixedres=1&notouch=1`);
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
await page.evaluate(() => { localStorage.removeItem('raft_fan_save_v1'); window.__RAFT.onNewGame(); });
await page.waitForTimeout(500);
const out = {};
out.shark = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  g.give('plank', 5, true); g.give('palm_leaf', 2, true); g.craft('spear'); g.setTool('spear');
  g.shark.timer = 0.02; g.shark.angle = 0.3; g.shark.pos.set(11, -1, 3);
  let f = 0; while (f < 60 * 25 && g.shark.state !== 'bite') { g.update(1 / 60); f++; }
  const st = { approach: +(f / 60).toFixed(1), state: g.shark.state, tile: g.shark.tile ? [g.shark.tile.gx, g.shark.tile.gz] : null };
  // 等第一口
  f = 0; while (f < 60 * 4 && g.shark.tile && g.shark.tile.bites < 1) { g.update(1 / 60); f++; }
  const tile = g.shark.tile;
  st.bites1 = tile ? tile.bites : null;
  // 修理
  R.aimAt(tile.x, 0.34, tile.z); g.update(1 / 60);
  st.targetLabel = g.target ? g.target.label : null;
  g.interact(); st.bitesAfterRepair = tile.bites;
  // 走到靠鲨鱼的边缘地块
  const tx = tile.x, tz = tile.z;
  // 找与鲨鱼同侧最近的木筏点
  for (const t of g.tiles.values()) {
    const d1 = Math.hypot(t.x - g.shark.pos.x, t.z - g.shark.pos.z);
    if (d1 < Math.hypot(g.player.x - g.shark.pos.x, g.player.z - g.shark.pos.z)) {
      // 站到该地块朝向鲨鱼的一侧
      const dx = g.shark.pos.x - t.x, dz = g.shark.pos.z - t.z, dn = Math.hypot(dx, dz) || 1;
      g.player.x = t.x + dx / dn * 0.78; g.player.z = t.z + dz / dn * 0.78; g.player.feetY = 0.34;
    }
  }
  st.distToShark = +Math.hypot(g.shark.pos.x - g.player.x, g.shark.pos.z - g.player.z).toFixed(2);
  const hp0 = g.shark.hp; let hits = 0;
  for (let k = 0; k < 3; k++) {
    R.aimAt(g.shark.pos.x, 0.2, g.shark.pos.z); g.update(1 / 60);
    g.spear.cooldown = 0; const h0 = g.shark.hp; g.thrustSpear();
    if (g.shark.hp < h0) hits++;
    step(10);
  }
  st.hp0 = hp0; st.hits = hits; st.finalState = g.shark.state; st.raw_shark = g.count('raw_shark'); st.repelled = g.stats.sharksRepelled;
  return st;
});
// 死亡与复活
out.death = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  g.damagePlayer(500);
  return { state: g.state, deathVisible: !document.getElementById('death').classList.contains('hidden') };
});
await page.waitForTimeout(400); await page.screenshot({ path: join(root, 'shots', 'extra_01_death.png') });
out.respawn = await page.evaluate(() => { document.getElementById('btnRespawn').click(); const g = window.__RAFT.game; return { state: g.state, hp: g.vitals.health, deathHidden: document.getElementById('death').classList.contains('hidden') }; });
// 暂停→操作说明（验证层级在最上）
await page.click('#btnPause'); await page.waitForTimeout(250);
await page.evaluate(() => document.getElementById('btnPauseHelp').click()); await page.waitForTimeout(300);
await page.screenshot({ path: join(root, 'shots', 'extra_02_help_over_pause.png') });
await page.evaluate(() => { window.__RAFT.ui.closeModal(); window.__RAFT.onResume(); });
// 黄昏
await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  g.give('plank', 40, true); g.give('palm_leaf', 20, true); g.give('plastic', 10, true); g.give('stone', 10, true);
  for (const [gx, gz] of [[2,0],[0,2],[1,2],[2,1]]) g.addTile(gx, gz, 0, (gx + gz) % 4);
  const t = [...g.tiles.values()].find((t) => t.gx === 0 && t.gz === 0); g.placeStructure(t, 'purifier'); g.purifierAddFuel(t.structure);
  g.tod = 17.5 / 24 * 480; g.world.setTime(g.hours()); g.update(1 / 60);
  window.__RAFT.freeCam = [9.5, 3.6, 8.0, 0.2, 0.9, -0.8, 58];
});
await page.waitForTimeout(1100); await page.screenshot({ path: join(root, 'shots', 'extra_03_dusk.png') });
// 岛屿近景（新棕榈）
await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  g.tod = 14.5 / 24 * 480; g.world.setTime(g.hours()); g.shark.timer = 1e9;
  if (g.island) g.removeIsland(); g.islandTimer = 0.02; g.islandSpawnedOnce = false;
  for (let i = 0; i < 4; i++) g.update(1 / 60);
  const isl = g.island; isl.z = -6; isl.x = isl.laneX; g.update(1 / 60);
  window.__RAFT.freeCam = [isl.x + 4, 4.6, isl.z + 15.5, isl.x, 1.6, isl.z, 58];
});
await page.waitForTimeout(1100); await page.screenshot({ path: join(root, 'shots', 'extra_04_island_palms.png') });
// 存档后刷新→继续游戏按钮
await page.evaluate(() => { const R = window.__RAFT; R.freeCam = null; R.onResume && 0; const g = R.game; g.state = 'playing'; g.save(); });
await page.reload();
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
await page.waitForTimeout(600);
out.continueBtn = await page.evaluate(() => ({ hasSave: window.__RAFT.ui.opts.hasSave(), visible: !document.getElementById('btnContinue').classList.contains('hidden') }));
await page.screenshot({ path: join(root, 'shots', 'extra_05_menu_continue.png') });
await page.click('#btnContinue'); await page.waitForTimeout(900);
out.afterContinue = await page.evaluate(() => { const g = window.__RAFT.game; return { state: g.state, tool: g.tool, tiles: g.tiles.size }; });
await page.close();

// ---------- B. 触屏模式（横屏手机视口） ----------
const m = await browser.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
m.on('console', (x) => { if (x.type() === 'error') logs.push('[B error] ' + x.text()); });
m.on('pageerror', (e) => logs.push('[B pageerror] ' + e.message));
await m.goto(`file://${join(root, 'index.html')}?fixedres=1&touch=1`);
await m.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
await m.waitForTimeout(600);
await m.screenshot({ path: join(root, 'shots', 'mobile_01_menu.png') });
await m.evaluate(() => window.__RAFT.onNewGame());
await m.waitForTimeout(700);
await m.screenshot({ path: join(root, 'shots', 'mobile_02_hud.png') });
const touch = {};
touch.dom = await m.evaluate(() => {
  const touchEl = document.getElementById('touch');
  const ids = ['joyZone', 'joyBase', 'joyKnob', 'btnUse', 'btnInteract', 'btnPlace'];
  const r = {};
  for (const id of ids) { const el = document.getElementById(id); const b = el.getBoundingClientRect(); r[id] = { w: Math.round(b.width), h: Math.round(b.height), vis: getComputedStyle(el).display !== 'none' && !el.classList.contains('hidden') }; }
  r.touchDisplay = getComputedStyle(touchEl).display;
  r.isTouch = window.__RAFT.ui.isTouch;
  return r;
});
// 模拟：左摇杆向前
await m.evaluate(() => {
  const jz = document.getElementById('joyZone');
  const b = jz.getBoundingClientRect();
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  jz.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: cx, clientY: cy - 30, bubbles: true }));
  jz.dispatchEvent(new PointerEvent('pointermove', { pointerId: 11, pointerType: 'touch', clientX: cx, clientY: cy - 70, bubbles: true }));
});
await m.waitForTimeout(150);
touch.joy = await m.evaluate(() => ({ joy: { ...window.__RAFT.ui.joy }, move: { ...window.__RAFT.game.moveInput }, p: { x: window.__RAFT.game.player.x, z: window.__RAFT.game.player.z } }));
await m.waitForTimeout(1400);
touch.moved = await m.evaluate(() => { const g = window.__RAFT.game; return { x: g.player.x, z: g.player.z, yaw: g.player.yaw }; });
// 松手
await m.evaluate(() => { const jz = document.getElementById('joyZone'); jz.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'touch', bubbles: true })); });
await m.waitForTimeout(100);
touch.joyEnd = await m.evaluate(() => ({ joy: { ...window.__RAFT.ui.joy }, move: { ...window.__RAFT.game.moveInput } }));
// 右半屏滑动转视角
await m.evaluate(() => {
  const c = document.getElementById('gl');
  c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 21, pointerType: 'touch', clientX: 600, clientY: 200, bubbles: true }));
  window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 21, pointerType: 'touch', clientX: 660, clientY: 190, bubbles: true }));
  window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 21, pointerType: 'touch', bubbles: true }));
});
await m.waitForTimeout(120);
touch.yaw = await m.evaluate(() => window.__RAFT.game.player.yaw);
// 点抛钩按钮
await m.evaluate(() => { const b = document.getElementById('btnUse'); b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 31, pointerType: 'touch', bubbles: true })); });
await m.waitForTimeout(250);
touch.use = await m.evaluate(() => ({ hook: window.__RAFT.game.hook.state, toastText: document.getElementById('toasts') ? document.getElementById('toasts').innerText.slice(0, 60) : '' }));
await m.waitForTimeout(500);
await m.screenshot({ path: join(root, 'shots', 'mobile_03_play.png') });
const consoleDump1 = {};
console.log(JSON.stringify({ desktop: out, touch }, null, 1));
console.log('LOGS:', logs.length ? '\n' + logs.slice(0, 15).join('\n') : 'none');
await browser.close();
