import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const logs = [];
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
await page.goto(`file://${join(root, 'index.html')}?fixedres=1&notouch=1`);
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
const res = await page.evaluate(() => {
  const R = window.__RAFT, g = R.game;
  R.onNewGame();
  g.shark.timer = 1e9;
  g.islandTimer = 0.02; g.islandSpawnedOnce = false;
  for (let i = 0; i < 3; i++) g.update(1 / 60);
  const isl = g.island;
  isl.z = -(isl.R * 0.88 + 2.0); isl.x = 0; isl.laneX = 15; isl.docked = true; g.docked = true;
  for (let i = 0; i < 60 * 6; i++) g.update(1 / 60);
  const shoreZ = isl.z + isl.R * 0.88;
  g.player.x = 0.2; g.player.z = 1.6; g.player.yaw = 0; g.player.feetY = 0.34;
  g.moveInput.y = 1; g.moveInput.x = 0;
  const trail = [];
  let onIsland = false, tOn = 0;
  for (let f = 0; f < 60 * 5; f++) {
    g.update(1 / 60);
    if (f % 12 === 0) trail.push([+g.player.z.toFixed(2), +g.player.feetY.toFixed(2)]);
    if (!onIsland && g.player.feetY > 0.42) { onIsland = true; tOn = +(f / 60).toFixed(2); }
    if (onIsland && g.player.z < isl.z + isl.R * 0.4) break;
  }
  g.moveInput.y = 0;
  return { shoreZ: +shoreZ.toFixed(2), islZ: +isl.z.toFixed(2), onIsland, tOn, endZ: +g.player.z.toFixed(2), endFeetY: +g.player.feetY.toFixed(2), trail: trail.slice(0, 30) };
});
console.log(JSON.stringify(res));
console.log('LOGS:', logs.length ? logs.join('\n') : 'none');
await browser.close();
