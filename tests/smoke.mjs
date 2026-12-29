import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const query = args[0] || 'fixedres=1&notouch=1';
const outPrefix = args[1] || 'smoke';

const browser = await chromium.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));

const url = `file://${join(root, 'index.html')}?${query}`;
await page.goto(url);
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready, null, { timeout: 30000 }).catch((e) => logs.push('WAIT READY TIMEOUT: ' + e.message));
await page.waitForTimeout(2500);
await page.screenshot({ path: join(root, 'shots', outPrefix + '_menu.png') });
const info = await page.evaluate(() => {
  const g = window.__RAFT.game;
  return { state: g.state, debug: g.debugState(), webgl: window.__RAFT.renderer.capabilities.isWebGL2, info: window.__RAFT.renderer.info.render, mem: window.__RAFT.renderer.info.memory };
});
console.log(JSON.stringify(info, null, 1).slice(0, 1600));
console.log('LOGS:', logs.length ? '\n' + logs.slice(0, 20).join('\n') : 'none');
await browser.close();
