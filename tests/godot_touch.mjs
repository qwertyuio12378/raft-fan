// 触屏模拟验证：触摸点击菜单按钮、背包、快捷栏是否生效
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = '/home/user/Doubao/chats/38462458997989634/raft-fan/godot';
const mime = {'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.pck':'application/octet-stream','.png':'image/png','.svg':'image/svg+xml'};
const srv = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split('?')[0]); if(p==='/')p='/index.html';
  const f = path.join(root,p);
  if(!fs.existsSync(f)){res.writeHead(404);res.end('404');return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(f).pipe(res);
}).listen(8094);
const b = await chromium.launch({executablePath:'/usr/local/bin/chromium', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--hide-scrollbars']});
const ctx = await b.newContext({viewport:{width:1280,height:720}, hasTouch:true});
const pg = await ctx.newPage();
const logs=[]; pg.on('console',m=>{if(m.type()==='error')logs.push(m.text());});
await pg.goto('http://127.0.0.1:8094/index.html',{waitUntil:'load',timeout:60000});
await pg.waitForTimeout(10000);
await pg.touchscreen.tap(640, 352);      // 新游戏
await pg.waitForTimeout(7000);
await pg.screenshot({path:'shots/t_play.png'});
await pg.touchscreen.tap(1170, 34);      // 背包按钮
await pg.waitForTimeout(1500);
await pg.screenshot({path:'shots/t_craft.png'});
console.log('errors:', logs.length, logs.slice(0,3).join(' | '));
await b.close(); srv.close();
