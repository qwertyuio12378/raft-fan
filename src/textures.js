// 程序化手绘风贴图（Canvas 生成，无外部图片依赖）
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  return c;
}

function toTex(c, { repeat = true, srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

function woodCanvas(base1, base2, dark, seed) {
  const r = rng(seed);
  return makeCanvas(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, base1); g.addColorStop(0.5, base2); g.addColorStop(1, base1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 大块色斑
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rw = 60 + r() * 180, rh = 22 + r() * 46;
      ctx.globalAlpha = 0.05 + r() * 0.08;
      ctx.fillStyle = r() > 0.5 ? '#fff0d0' : dark;
      ctx.beginPath(); ctx.ellipse(x, y, rw, rh, (r() - 0.5) * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    // 木纹长线
    ctx.globalAlpha = 1;
    for (let i = 0; i < 64; i++) {
      const y0 = r() * h;
      const amp = 4 + r() * 12, freq = 0.004 + r() * 0.008, ph = r() * 6.28;
      ctx.beginPath();
      for (let x = -10; x <= w + 10; x += 10) {
        const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 2.7 + ph * 2) * amp * 0.25;
        if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      const isDark = r() > 0.32;
      ctx.strokeStyle = isDark ? dark : '#ffe4bd';
      ctx.globalAlpha = isDark ? 0.16 + r() * 0.34 : 0.1 + r() * 0.2;
      ctx.lineWidth = 0.7 + r() * 2.2;
      ctx.stroke();
    }
    // 木节
    for (let k = 0; k < 3; k++) {
      const kx = 60 + r() * (w - 120), ky = 70 + r() * (h - 140);
      for (let ring = 5; ring >= 1; ring--) {
        ctx.beginPath();
        ctx.ellipse(kx, ky, ring * 5.5, ring * 3.1, 0.2, 0, Math.PI * 2);
        ctx.strokeStyle = dark; ctx.globalAlpha = 0.18 + (5 - ring) * 0.06;
        ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(kx, ky, 4, 2.4, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = dark; ctx.globalAlpha = 0.55; ctx.fill();
    }
    // 细颗粒
    ctx.globalAlpha = 1;
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = r() > 0.5 ? '#fff2d8' : dark;
      ctx.globalAlpha = 0.04 + r() * 0.06;
      ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    // 上下压边
    const eg = ctx.createLinearGradient(0, 0, 0, h);
    eg.addColorStop(0, 'rgba(60,30,10,0.35)'); eg.addColorStop(0.06, 'rgba(60,30,10,0)');
    eg.addColorStop(0.94, 'rgba(60,30,10,0)'); eg.addColorStop(1, 'rgba(60,30,10,0.35)');
    ctx.fillStyle = eg; ctx.fillRect(0, 0, w, h);
  });
}

export function makeTextures() {
  const T = {};

  T.wood = toTex(woodCanvas('#cb9057', '#bd7f45', '#6e431f', 11));
  T.woodDark = toTex(woodCanvas('#8f5e36', '#7d4f2c', '#472a12', 23));
  T.woodLight = toTex(woodCanvas('#dfa96a', '#ce9352', '#8a5a2c', 37));

  // 树皮（横向环纹）
  T.bark = toTex(makeCanvas(256, 512, (ctx, w, h) => {
    const r = rng(77);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#8d6138'); g.addColorStop(0.5, '#a77848'); g.addColorStop(1, '#7f5630');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 26 + r() * 14) {
      ctx.strokeStyle = 'rgba(60,36,16,0.55)'; ctx.lineWidth = 3 + r() * 3;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const yy = y + Math.sin(x * 0.04 + y) * 4;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230,190,140,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y + 6); ctx.lineTo(w, y + 5); ctx.stroke();
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = r() > 0.5 ? '#5d3d1f' : '#d9b184';
      ctx.globalAlpha = 0.12 + r() * 0.15;
      ctx.fillRect(r() * w, r() * h, 2, 2 + r() * 5);
    }
  }));

  // 棕榈叶（带透明通道）
  T.leaf = toTex(makeCanvas(256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    // 叶片刻线
    for (let v = 0.03; v < 0.985; v += 0.022) {
      const t = v;
      const halfW = (w * 0.47) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.02)), 0.5) * (0.82 + 0.18 * Math.sin(t * 60));
      const y = h - t * h;
      const dir = Math.sign(Math.sin(t * 60));
      const len = halfW * (0.92 + 0.08 * dir);
      const g = ctx.createLinearGradient(cx, y, cx + len, y - 14);
      g.addColorStop(0, '#4a9c3c'); g.addColorStop(0.5, '#6ec254'); g.addColorStop(1, '#93dc68');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, y + 6);
      ctx.quadraticCurveTo(cx + len * 0.55, y - 2, cx + len, y - 22);
      ctx.lineTo(cx + len * 0.96, y - 6);
      ctx.quadraticCurveTo(cx + len * 0.5, y + 2, cx, y - 4);
      ctx.closePath(); ctx.fill();
      // 左侧
      ctx.beginPath();
      ctx.moveTo(cx, y + 6);
      ctx.quadraticCurveTo(cx - len * 0.55, y - 2, cx - len, y - 22);
      ctx.lineTo(cx - len * 0.96, y - 6);
      ctx.quadraticCurveTo(cx - len * 0.5, y + 2, cx, y - 4);
      ctx.closePath(); ctx.fill();
    }
    // 中脉
    const mg = ctx.createLinearGradient(0, 0, 0, h);
    mg.addColorStop(0, '#3a7a2e'); mg.addColorStop(0.5, '#6db84a'); mg.addColorStop(1, '#3a7a2e');
    ctx.strokeStyle = mg; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, h - 4); ctx.lineTo(cx, 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(210,240,160,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, h - 8); ctx.lineTo(cx, 14); ctx.stroke();
  }), { repeat: false });

  // 沙子
  T.sand = toTex(makeCanvas(512, 512, (ctx, w, h) => {
    const r = rng(5);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ead7a4'); g.addColorStop(0.5, '#e2cc94'); g.addColorStop(1, '#ead7a4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = 'rgba(180,150,95,0.22)'; ctx.lineWidth = 2 + r() * 2;
      ctx.beginPath();
      const y0 = r() * h;
      for (let x = 0; x <= w; x += 24) {
        const yy = y0 + Math.sin((x / w) * Math.PI * 2 + i * 1.7) * 16 + Math.sin((x / w) * Math.PI * 6 + i) * 4;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = r() > 0.5 ? '#fff3d2' : '#b9995f';
      ctx.globalAlpha = 0.12 + r() * 0.22;
      const s = 1 + r() * 2.2;
      ctx.fillRect(r() * w, r() * h, s, s);
    }
  }));
  T.sand.repeat.set(5, 5);

  // 地形细节（灰度乘法贴图）
  T.ground = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    const r = rng(91);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = r() > 0.4 ? '#e6e6e6' : '#f5f5f5';
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 10 + r() * 36, 8 + r() * 22, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = r() > 0.5 ? '#d9d9d9' : '#ffffff';
      ctx.globalAlpha = 0.35;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
  }));
  T.ground.repeat.set(3, 3);

  // 岩石
  T.rock = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    const r = rng(41);
    ctx.fillStyle = '#98a1a7'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = r() > 0.5 ? '#b3bcc2' : '#7b858c';
      ctx.globalAlpha = 0.28 + r() * 0.25;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 12 + r() * 46, 8 + r() * 26, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = 'rgba(70,78,84,0.55)'; ctx.lineWidth = 1.5 + r() * 2;
      ctx.beginPath();
      let x = r() * w, y = r() * h; ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = r() > 0.5 ? '#ffffff' : '#4b545a';
      ctx.globalAlpha = 0.08 + r() * 0.1;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
  }));

  // 金属（带锈迹）
  T.metal = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    const r = rng(63);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#9fa9b1'); g.addColorStop(0.5, '#8693a0'); g.addColorStop(1, '#9aa5ad');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(235,240,245,0.35)' : 'rgba(60,70,80,0.35)';
      ctx.lineWidth = 1;
      const y = r() * h, x = r() * w;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20 + r() * 60, y + (r() - 0.5) * 10); ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = '#b4633a'; ctx.globalAlpha = 0.1 + r() * 0.32;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 6 + r() * 24, 4 + r() * 14, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }));

  // 塑料桶
  T.barrel = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#2e6cb2'); g.addColorStop(0.35, '#4f95dd'); g.addColorStop(0.65, '#3c82cc'); g.addColorStop(1, '#2b63a4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(235,246,255,0.9)';
    ctx.fillRect(0, 30, w, 22); ctx.fillRect(0, h - 52, w, 16);
    ctx.fillStyle = 'rgba(20,50,90,0.35)';
    ctx.fillRect(0, 26, w, 5); ctx.fillRect(0, 52, w, 5); ctx.fillRect(0, h - 36, w, 5);
    const r = rng(3);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = r() > 0.5 ? '#e8f2ff' : '#1e4a80'; ctx.globalAlpha = 0.1 + r() * 0.15;
      ctx.fillRect(r() * w, r() * h, 2 + r() * 8, 1 + r() * 3);
    }
  }));

  // 收集网（透明绳网）
  T.net = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    const step = 42;
    for (let i = -h; i < w + h; i += step) {
      ctx.strokeStyle = '#8a6a3e'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.strokeStyle = '#d8b982'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
    }
  }), { repeat: true });

  // 破损裂缝贴花
  T.crack = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = rng(8);
    ctx.strokeStyle = 'rgba(40,22,8,0.85)'; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      let x = w * (0.3 + r() * 0.4), y = h * (0.3 + r() * 0.4), a = r() * 6.28;
      ctx.lineWidth = 3.5 + r() * 2;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * (14 + r() * 18); y += Math.sin(a) * (14 + r() * 18); ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }), { repeat: false });

  // 柔和光斑粒子
  T.soft = toTex(makeCanvas(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }), { repeat: false, srgb: true });

  return T;
}
