// 从旧版 src/textures.js 的 Canvas 生成器导出 PNG 贴图 + 法线图到 Godot 工程
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = '/home/user/Doubao/chats/38462458997989634/raft-fan';
const outDir = root + '/godot-src/assets/tex';
const srv = http.createServer((req,res)=>{
  if(req.url === '/tex.js'){
    let s = fs.readFileSync(root + '/src/textures.js','utf8');
    s = s.replace(/^import .*$/m,'').replace(/^export /gm,'');
    res.writeHead(200,{'Content-Type':'application/javascript'}); res.end(s); return;
  }
  res.writeHead(200,{'Content-Type':'text/html'});
  res.end('<html><body><script>window.THREE={CanvasTexture:class{constructor(c){this.image=c;this.repeat={set(){}}}},SRGBColorSpace:1,RepeatWrapping:2}};</script><script src="/tex.js"></script></body></html>');
}).listen(8095);
const b = await chromium.launch({executablePath:'/usr/local/bin/chromium', args:['--no-sandbox','--disable-dev-shm-usage']});
const pg = await b.newPage();
await pg.goto('http://127.0.0.1:8095/');
await pg.waitForFunction(()=>typeof window.makeTextures==='function');
await pg.evaluate(()=>{ window.THREE = { CanvasTexture: class { constructor(c){ this.image=c; this.repeat={set(){}}; } }, SRGBColorSpace:1, RepeatWrapping:2 }; });
const keys = await pg.evaluate(()=>{ try { window.__T = makeTextures(); } catch(e){ return ['ERR:'+e.message+' @ '+e.stack]; } return Object.keys(window.__T); });
console.log('keys', keys.join(','));
if(keys[0] && keys[0].startsWith('ERR:')){ await b.close(); srv.close(); process.exit(1); }
const map = { wood:'wood', woodDark:'wood_dark', woodLight:'wood_light', woodDeck:'wood_deck', crate:'crate', bark:'bark', leaf:'leaf', grassBlade:'grass', sand:'sand', ground:'ground', rock:'rock', metal:'metal', barrel:'barrel', net:'net', crack:'crack',
  woodN:'wood_normal', woodDarkN:'wood_dark_normal', woodLightN:'wood_light_normal', woodDeckN:'wood_deck_normal', crateN:'crate_normal', barkN:'bark_normal', sandN:'sand_normal', groundN:'ground_normal', rockN:'rock_normal', metalN:'metal_normal', barrelN:'barrel_normal' };
for(const k of keys){
  if(!map[k]) continue;
  const url = await pg.evaluate((k)=>{ const t=window.__T[k]; const c=t.image; const c2=document.createElement('canvas'); const w=Math.min(1024,c.width), h=Math.min(1024,c.height); c2.width=w; c2.height=h; c2.getContext('2d').drawImage(c,0,0,w,h); return c2.toDataURL('image/png'); }, k);
  fs.writeFileSync(path.join(outDir, map[k]+'.png'), Buffer.from(url.split(',')[1],'base64'));
  console.log('saved', map[k]);
}
await b.close(); srv.close();
