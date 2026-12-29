import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--hide-scrollbars'] });
const errs = [];
const results = [];
const ok = (name, cond, extra='') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const frames = (p, n=3) => p.evaluate((n) => new Promise((res) => { let k=0; const f=()=>{ if (++k>=n) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), n);
// --- 桌面 1280x720 ---
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => errs.push(e.message));
await page.goto(`file://${join(root,'index.html')}?fixedres=1&notouch=1`);
await page.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
await page.evaluate(() => { localStorage.clear(); window.__RAFT.onNewGame(); const g = window.__RAFT.game; g.give('plank',20,true); g.give('palm_leaf',20,true); g.give('plastic',10,true); g.give('scrap',10,true); g.give('stone',10,true); g.setTool('hammer'); });
await frames(page);
const vis = (p, sel) => p.evaluate(s => !document.querySelector(s).classList.contains('hidden'), sel);
const rect = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, r:r.right, b:r.bottom }; }, sel);
ok('desktop sheet open on hammer', await vis(page, '#buildSheet'));
await page.screenshot({ path: join(root,'shots','v13_build_open.png') });
await page.click('#btnBuildClose'); await frames(page);
ok('desktop sheet closed after ✕', !(await vis(page, '#buildSheet')));
ok('desktop hint asks reopen', (await page.textContent('#aimHint')).includes('重新打开建造菜单'), await page.textContent('#aimHint'));
await page.screenshot({ path: join(root,'shots','v13_build_closed.png') });
await page.evaluate(() => window.__RAFT.ui.doUse()); await frames(page);
ok('desktop reopen via use', await vis(page, '#buildSheet'));
await page.evaluate(() => window.__RAFT.game.setTool('hook')); await frames(page);
ok('switch to hook hides sheet', !(await vis(page, '#buildSheet')));
await page.evaluate(() => window.__RAFT.game.setTool('hammer')); await frames(page);
ok('back to hammer reopens sheet', await vis(page, '#buildSheet'));
// 选一个配方进入放置模式
await page.evaluate(() => window.__RAFT.game.setBuildMode('foundation')); await frames(page);
ok('placing bar shown', await vis(page, '#buildSheet') && await page.evaluate(() => document.querySelector('#buildSheet').classList.contains('placing')));
await page.screenshot({ path: join(root,'shots','v13_build_placing.png') });
await page.click('#btnCancelBuild'); await frames(page);
ok('cancel returns to selection', await vis(page, '#buildSheet') && !(await page.evaluate(() => document.querySelector('#buildSheet').classList.contains('placing'))));
await page.close();

// --- 触屏手机横屏 915x412 ---
const m = await browser.newPage({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
m.on('pageerror', e => errs.push(e.message));
await m.goto(`file://${join(root,'index.html')}?fixedres=1&touch=1`);
await m.waitForFunction(() => window.__RAFT && window.__RAFT.ready);
await m.evaluate(() => { localStorage.clear(); window.__RAFT.onNewGame(); const g = window.__RAFT.game; g.give('plank',20,true); g.give('palm_leaf',20,true); g.give('plastic',10,true); g.give('scrap',10,true); g.give('stone',10,true); g.setTool('hammer'); });
await frames(m);
const sheet = await rect(m, '#buildSheet'); const joy = await rect(m, '#joyZone'); const useBtn = await rect(m, '#btnUse');
ok('mobile sheet avoids joystick zone', sheet.x > joy.r, `sheet.x=${Math.round(sheet.x)} joy.r=${Math.round(joy.r)}`);
ok('mobile sheet avoids use button', sheet.r < useBtn.x, `sheet.r=${Math.round(sheet.r)} use.x=${Math.round(useBtn.x)}`);
ok('mobile touch layer above sheet', await m.evaluate(() => +getComputedStyle(document.getElementById('touch')).zIndex > +getComputedStyle(document.getElementById('buildSheet')).zIndex));
await m.screenshot({ path: join(root,'shots','v13_touch_build.png') });
await m.tap('#btnBuildClose'); await frames(m);
ok('mobile ✕ closes sheet', !(await vis(m, '#buildSheet')));
ok('mobile hint asks reopen', (await m.textContent('#aimHint')).includes('重新打开建造菜单'), await m.textContent('#aimHint'));
await m.evaluate(() => window.__RAFT.ui.doUse()); await frames(m);
ok('mobile use button reopens', await vis(m, '#buildSheet'));
await m.evaluate(() => window.__RAFT.game.setBuildMode('foundation')); await frames(m);
const bar = await rect(m, '#buildSheet'); const joy2 = await rect(m, '#joyZone');
ok('mobile placing bar avoids joystick', bar.x > joy2.r, `bar.x=${Math.round(bar.x)} joy.r=${Math.round(joy2.r)} bar=${Math.round(bar.w)}x${Math.round(bar.h)}`);
ok('mobile placing bar avoids use btn', bar.r < (await rect(m, '#btnUse')).x);
await m.screenshot({ path: join(root,'shots','v13_touch_placing.png') });
// 摇杆可正常拖动：在 joyBase 上按下并拖动
const jb = await rect(m, '#joyBase');
const before = await m.evaluate(() => ({ x: window.__RAFT.game.moveInput.x, y: window.__RAFT.game.moveInput.y }));
await m.touchscreen.tap(jb.x + jb.w/2, jb.y + jb.h/2);
await frames(m);
// 模拟指针拖动
await m.mouse.move(jb.x + jb.w/2, jb.y + jb.h/2); await m.mouse.down(); await m.mouse.move(jb.x + jb.w/2 + 35, jb.y + jb.h/2, { steps: 4 }); await frames(m);
const during = await m.evaluate(() => ({ x: window.__RAFT.game.moveInput.x, y: window.__RAFT.game.moveInput.y }));
await m.mouse.up();
ok('joystick works while sheet open', Math.abs(during.x) > 0.2, JSON.stringify({before, during}));
await m.close();
await browser.close();
console.log(results.join('\n'));
console.log('PAGE ERRORS:', errs.length ? errs.join('\n') : 'none');
