// Godot Web 版截图与交互检查（chromium + swiftshader 软件渲染）
import pw from '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.js';
const { chromium } = pw;
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = '/home/user/Doubao/chats/38462458997989634/raft-fan/godot';
const mime = {'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.pck':'application/octet-stream','.png':'image/png','.svg':'image/svg+xml'};
const srv = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split('?')[0]); if(p==='/')p='/index.html';
  const f = path.join(root,p);
  if(!fs.existsSync(f)){res.writeHead(404);res.end('404');return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(f).pipe(res);
}).listen(8093);
const out = '/home/user/Doubao/chats/38462458997989634/raft-fan/shots';
const b = await chromium.launch({executablePath:'/usr/local/bin/chromium', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--hide-scrollbars']});
const pg = await b.newPage({viewport:{width:1280,height:720}});
const logs=[]; pg.on('console',m=>{ if(m.type()==='error'||m.type()==='warning'||m.text().includes('SELFTEST')) logs.push(m.type()+': '+m.text()); });
pg.on('pageerror',e=>logs.push('PAGEERR: '+e.message));
await pg.goto('http://127.0.0.1:8093/index.html',{waitUntil:'load',timeout:60000});
const steps = (process.argv[2]||'menu').split(',');
await pg.waitForTimeout(9000);
await pg.screenshot({path: out+'/g_menu.png'});
console.log('menu shot');
for(const s of steps){
  if(s==='play'){
    await pg.mouse.click(640, 352);
    await pg.waitForTimeout(5500);
    await pg.screenshot({path: out+'/g_play.png'});
    console.log('play shot');
  } else if(s==='hammer'){
    await pg.keyboard.press('Digit2');
    await pg.waitForTimeout(1200);
    await pg.screenshot({path: out+'/g_build.png'});
    console.log('build shot');
  } else if(s==='craft'){
    await pg.keyboard.press('KeyB');
    await pg.waitForTimeout(1200);
    await pg.screenshot({path: out+'/g_craft.png'});
    console.log('craft shot');
  } else if(s==='closecraft'){
    await pg.keyboard.press('Escape');
    await pg.waitForTimeout(800);
  } else if(s==='hook'){
    await pg.keyboard.press('Digit1');
    await pg.waitForTimeout(800);
  } else if(s==='use'){
    await pg.mouse.click(640, 360);
    await pg.waitForTimeout(900);
  } else if(s==='cheat7'){
    await pg.keyboard.press('Digit0'); await pg.waitForTimeout(400);
    await pg.keyboard.press('Digit7'); await pg.waitForTimeout(2500);
    await pg.screenshot({path: out+'/g_facilities.png'}); console.log('facilities shot');
  } else if(s==='cheat9'){
    await pg.keyboard.press('Digit9'); await pg.waitForTimeout(1500);
    await pg.screenshot({path: out+'/g_shark.png'}); console.log('shark shot');
  } else if(s==='cheat8'){
    await pg.keyboard.press('Digit8'); await pg.waitForTimeout(2500);
    await pg.screenshot({path: out+'/g_island.png'}); console.log('island shot');
  } else if(s==='shot'){
    await pg.screenshot({path: out+'/g_'+Date.now()+'.png'});
  }
}
console.log('logs:', logs.slice(0,20).join('\n'));
await b.close(); srv.close();
