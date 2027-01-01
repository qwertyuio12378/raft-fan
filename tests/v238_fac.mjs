import pw from '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.js';
const { chromium } = pw;
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2] || '/home/user/Doubao/chats/38462458997989634/raft-fan/godot';
const mime = {'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.pck':'application/octet-stream','.png':'image/png','.svg':'image/svg+xml'};
const srv = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split('?')[0]); if(p==='/')p='/index.html';
  const f = path.join(root,p);
  if(!fs.existsSync(f)){res.writeHead(404);res.end('404');return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(f).pipe(res);
}).listen(8103);
const out = '/home/user/Doubao/chats/38462458997989634/raft-fan/shots';
const b = await chromium.launch({executablePath:'/usr/local/bin/chromium', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--hide-scrollbars']});
const pg = await b.newPage({viewport:{width:1280,height:720}});
const logs=[]; pg.on('console',m=>{ if(m.type()==='error') logs.push(m.text()); });
await pg.goto('http://127.0.0.1:8103/index.html',{waitUntil:'load',timeout:60000});
await pg.waitForTimeout(8000);
await pg.mouse.click(640, 415);
await pg.waitForTimeout(7000);
await pg.keyboard.press('Digit2'); await pg.waitForTimeout(2200);
await pg.mouse.click(824, 234); await pg.waitForTimeout(2000);
await pg.screenshot({path: out+'/u238_facility.png'}); console.log('facility shot');
console.log('logs:', logs.slice(0,6).join(' | '));
await b.close(); srv.close();
