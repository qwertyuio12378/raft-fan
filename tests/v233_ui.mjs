import pw from '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.js';
const { chromium } = pw;
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[3] || '/home/user/Doubao/chats/38462458997989634/raft-fan/godot';
const mime = {'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.pck':'application/octet-stream','.png':'image/png','.svg':'image/svg+xml'};
const srv = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split('?')[0]); if(p==='/')p='/index.html';
  const f = path.join(root,p);
  if(!fs.existsSync(f)){res.writeHead(404);res.end('404');return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(f).pipe(res);
}).listen(8094);
const out = '/home/user/Doubao/chats/38462458997989634/raft-fan/shots';
const b = await chromium.launch({executablePath:'/usr/local/bin/chromium', args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--hide-scrollbars']});
const pg = await b.newPage({viewport:{width:1280,height:720}});
const logs=[]; pg.on('console',m=>{ if(m.type()==='error'||m.type()==='warning') logs.push(m.type()+': '+m.text()); });
pg.on('pageerror',e=>logs.push('PAGEERR: '+e.message));
await pg.goto('http://127.0.0.1:8094/index.html',{waitUntil:'load',timeout:60000});
await pg.waitForTimeout(9000);
await pg.mouse.click(640, 352);
await pg.waitForTimeout(6000);
for(const s of (process.argv[2]||'').split(',').filter(Boolean)){
  if(s==='hammer'){ await pg.keyboard.press('Digit2'); await pg.waitForTimeout(1500); }
  else if(s.startsWith('key:')){ await pg.keyboard.press(s.slice(4)); await pg.waitForTimeout(900); }
  else if(s.startsWith('click:')){ const [x,y]=s.slice(6).split('_').map(Number); await pg.mouse.move(x,y); await pg.waitForTimeout(150); await pg.mouse.down(); await pg.waitForTimeout(90); await pg.mouse.up(); await pg.waitForTimeout(1400); }
  else if(s.startsWith('hold:')){ const [k,ms]=s.slice(5).split('_'); await pg.keyboard.down(k); await pg.waitForTimeout(Number(ms)); await pg.keyboard.up(k); await pg.waitForTimeout(600); }
  else if(s.startsWith('wait:')){ await pg.waitForTimeout(Number(s.slice(5))); }
  else if(s.startsWith('look:')){ const [dx,dy]=s.slice(5).split('_').map(Number); await pg.mouse.move(640,360); await pg.mouse.down(); await pg.waitForTimeout(60);
    const N=8; for(let i=1;i<=N;i++){ await pg.mouse.move(640+dx*i/N, 360+dy*i/N); await pg.waitForTimeout(120); } await pg.mouse.up(); await pg.waitForTimeout(800); }
  else if(s.startsWith('shot:')){ await pg.screenshot({path: out+'/'+s.slice(5)+'.png'}); console.log('shot', s.slice(5)); }
}
console.log('logs:', logs.slice(0,12).join('\n'));
await b.close(); srv.close();
