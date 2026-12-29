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

let MAX_ANISO = 4;
export function setMaxAniso(v) { MAX_ANISO = Math.max(1, Math.min(16, v | 0)); }

function toTex(c, { repeat = true, srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = Math.max(aniso, MAX_ANISO);
  t.needsUpdate = true;
  return t;
}

// 木纹生成器：vertical=true 时纹理方向沿画布 Y 轴
function paintWood(ctx, w, h, opt) {
  const { seed, base1, base2, dark, light, vertical = false, knots = 3, lines = 70, edge = 0.35, cracks = 3 } = opt;
  const r = rng(seed);
  ctx.save();
  if (vertical) { ctx.translate(w, 0); ctx.rotate(Math.PI / 2); const t = w; w = h; h = t; }
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, base1); g.addColorStop(0.5, base2); g.addColorStop(1, base1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // 大块色斑（顺纹方向拉长）
  for (let i = 0; i < 30; i++) {
    const x = r() * w, y = r() * h, rw = 70 + r() * 220, rh = 14 + r() * 34;
    ctx.globalAlpha = 0.05 + r() * 0.09;
    ctx.fillStyle = r() > 0.5 ? light : dark;
    ctx.beginPath(); ctx.ellipse(x, y, rw, rh, (r() - 0.5) * 0.18, 0, Math.PI * 2); ctx.fill();
  }
  // 长年轮线
  ctx.globalAlpha = 1;
  for (let i = 0; i < lines; i++) {
    const y0 = r() * h;
    const amp = 2 + r() * 7, freq = 0.004 + r() * 0.007, ph = r() * 6.28;
    ctx.beginPath();
    for (let x = -12; x <= w + 12; x += 12) {
      const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph * 2) * amp * 0.22;
      if (x === -12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    const isDark = r() > 0.3;
    ctx.strokeStyle = isDark ? dark : light;
    ctx.globalAlpha = isDark ? 0.14 + r() * 0.3 : 0.1 + r() * 0.22;
    ctx.lineWidth = 0.6 + r() * 1.9;
    ctx.stroke();
  }
  // 木节（带周围绕纹）
  for (let k = 0; k < knots; k++) {
    const kx = 70 + r() * (w - 140), ky = 50 + r() * (h - 100);
    for (let ring = 6; ring >= 1; ring--) {
      ctx.beginPath();
      ctx.ellipse(kx, ky, ring * 6.5, ring * 2.6, 0, 0, Math.PI * 2);
      ctx.strokeStyle = dark; ctx.globalAlpha = 0.14 + (6 - ring) * 0.055;
      ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(kx, ky, 4.2, 2.0, 0, 0, Math.PI * 2);
    ctx.fillStyle = dark; ctx.globalAlpha = 0.6; ctx.fill();
  }
  // 干裂纹
  for (let i = 0; i < cracks; i++) {
    let x = r() * w, y = r() * h;
    ctx.strokeStyle = dark; ctx.globalAlpha = 0.35 + r() * 0.2; ctx.lineWidth = 0.8 + r() * 1.0;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += 26 + r() * 44; y += (r() - 0.5) * 5; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // 细颗粒
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = r() > 0.5 ? light : dark;
    ctx.globalAlpha = 0.035 + r() * 0.06;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function woodCanvas(base1, base2, dark, seed, light = '#ffe8c4') {
  return makeCanvas(512, 512, (ctx, w, h) => {
    paintWood(ctx, w, h, { seed, base1, base2, dark, light, knots: 3, lines: 70, cracks: 3 });
    // 上下压边（板与板之间的阴影）
    const eg = ctx.createLinearGradient(0, 0, 0, h);
    eg.addColorStop(0, 'rgba(52,26,8,0.42)'); eg.addColorStop(0.07, 'rgba(52,26,8,0)');
    eg.addColorStop(0.93, 'rgba(52,26,8,0)'); eg.addColorStop(1, 'rgba(52,26,8,0.42)');
    ctx.fillStyle = eg; ctx.fillRect(0, 0, w, h);
    // 左右磨损亮边
    const lg = ctx.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, 'rgba(255,236,200,0.10)'); lg.addColorStop(0.04, 'rgba(0,0,0,0)');
    lg.addColorStop(0.96, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(60,30,10,0.14)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);
  });
}

// 木筏甲板专用木板：木纹沿画布 Y 轴（贴合 BoxGeometry 顶面 v→z 的走向）
function deckCanvas(seed) {
  return makeCanvas(1024, 1024, (ctx, w, h) => {
    paintWood(ctx, w, h, { seed, base1: '#bb8854', base2: '#a5743f', dark: '#5c3a1c', light: '#f0d6ae', vertical: true, knots: 2, lines: 66, cracks: 4 });
    // 板头压暗（两端）
    const eg = ctx.createLinearGradient(0, 0, 0, h);
    eg.addColorStop(0, 'rgba(48,24,8,0.5)'); eg.addColorStop(0.09, 'rgba(48,24,8,0.04)');
    eg.addColorStop(0.91, 'rgba(48,24,8,0.04)'); eg.addColorStop(1, 'rgba(48,24,8,0.5)');
    ctx.fillStyle = eg; ctx.fillRect(0, 0, w, h);
    // 板边高光/阴影（左右边）
    const lg = ctx.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, 'rgba(255,230,190,0.16)'); lg.addColorStop(0.08, 'rgba(0,0,0,0)');
    lg.addColorStop(0.92, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(40,20,6,0.35)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);
    // 钉头
    ctx.fillStyle = '#3d2a18';
    for (const u of [0.22, 0.78]) for (const v of [0.10, 0.90]) {
      ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(w * u, h * v, 5, 0, 6.3); ctx.fill();
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#8a6a4a'; ctx.beginPath(); ctx.arc(w * u - 1.5, h * v - 1.5, 2, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#3d2a18';
    }
  });
}

// 物资箱贴图：横板 + 斜撑 + 边框 + 金属包角
function crateCanvas(seed) {
  return makeCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b47c42'; ctx.fillRect(0, 0, w, h);
    const r = rng(seed);
    // 四行横板
    for (let row = 0; row < 4; row++) {
      const y0 = row * 128;
      const shades = ['#c58a4d', '#b97e42', '#cc9257', '#b2783d'];
      ctx.fillStyle = shades[row % 4]; ctx.fillRect(0, y0, w, 128);
      const g = ctx.createLinearGradient(0, y0, 0, y0 + 128);
      g.addColorStop(0, 'rgba(255,225,180,0.18)'); g.addColorStop(0.12, 'rgba(0,0,0,0)');
      g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,20,6,0.45)');
      ctx.fillStyle = g; ctx.fillRect(0, y0, w, 128);
      // 木纹
      ctx.strokeStyle = 'rgba(90,52,22,0.35)';
      for (let i = 0; i < 14; i++) {
        const yy = y0 + 10 + r() * 108;
        ctx.lineWidth = 0.8 + r() * 1.6; ctx.globalAlpha = 0.3 + r() * 0.3;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 24) { const py = yy + Math.sin(x * 0.012 + i) * 5; if (!x) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // 板缝
      ctx.fillStyle = 'rgba(30,16,6,0.75)'; ctx.fillRect(0, y0 - 3, w, 6);
    }
    // 斜撑
    ctx.save();
    ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#a86f38'; ctx.fillRect(-w * 0.72, -34, w * 1.44, 68);
    ctx.strokeStyle = 'rgba(40,22,8,0.6)'; ctx.lineWidth = 6; ctx.strokeRect(-w * 0.72, -34, w * 1.44, 68);
    ctx.strokeStyle = 'rgba(255,220,170,0.22)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-w * 0.72, -22); ctx.lineTo(w * 0.72, -22); ctx.stroke();
    ctx.restore();
    // 外框
    ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 34; ctx.strokeRect(17, 17, w - 34, h - 34);
    ctx.strokeStyle = 'rgba(40,22,8,0.65)'; ctx.lineWidth = 5; ctx.strokeRect(2, 2, w - 4, h - 4); ctx.strokeRect(34, 34, w - 68, h - 68);
    // 金属包角
    for (const [cx, cy] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) {
      ctx.fillStyle = '#6d7880'; ctx.fillRect(cx - 22, cy - 22, 44, 44);
      ctx.fillStyle = '#9ba7ae'; ctx.fillRect(cx - 22, cy - 22, 44, 10);
      ctx.fillStyle = '#2b3338';
      ctx.beginPath(); ctx.arc(cx - 9, cy - 8, 4, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 9, cy + 8, 4, 0, 6.3); ctx.fill();
    }
    // 做旧斑点
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = r() > 0.5 ? '#5c3a1b' : '#e7bd85'; ctx.globalAlpha = 0.08 + r() * 0.12;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 8 + r() * 30, 4 + r() * 12, r() * 3, 0, 6.3); ctx.fill();
    }
  });
}

// 草丛贴图（透明底）
function grassBladeCanvas(seed) {
  return makeCanvas(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = rng(seed);
    ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const x0 = w * (0.16 + 0.68 * r());
      const lean = (r() - 0.5) * 110;
      const hgt = h * (0.42 + 0.52 * r());
      const w0 = 7 + r() * 8;
      const g = ctx.createLinearGradient(0, h, 0, h - hgt);
      const c1 = ['#3f7f2c', '#4b8f33', '#54a03a'][i % 3];
      const c2 = ['#7dc654', '#93d463', '#a8e072'][i % 3];
      g.addColorStop(0, c1); g.addColorStop(0.7, c2); g.addColorStop(1, '#c4ea86');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0 - w0 / 2, h);
      ctx.quadraticCurveTo(x0 - w0 * 0.4 + lean * 0.4, h - hgt * 0.6, x0 + lean, h - hgt);
      ctx.quadraticCurveTo(x0 + w0 * 0.4 + lean * 0.4, h - hgt * 0.55, x0 + w0 / 2, h);
      ctx.closePath(); ctx.fill();
    }
  });
}


// 由颜色贴图亮度推导切线空间法线贴图（Sobel 差分），让平面材质在光照下有凹凸质感
function normalFromTex(tex, strength = 2.2, size = 256) {
  const src = tex.image;
  const c = makeCanvas(size, size, (ctx) => { ctx.drawImage(src, 0, 0, size, size); });
  const d = c.getContext('2d').getImageData(0, 0, size, size).data;
  const lum = (x, y) => {
    x = (x + size) % size; y = (y + size) % size;
    const i = (y * size + x) * 4;
    return (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
  };
  const out = makeCanvas(size, size, (ctx) => {
    const img = ctx.createImageData(size, size); const o = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
        const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
        let nx = -dx, ny = dy, nz = 1;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
        const i = (y * size + x) * 4;
        o[i] = (nx / l * 0.5 + 0.5) * 255;
        o[i + 1] = (ny / l * 0.5 + 0.5) * 255;
        o[i + 2] = (nz / l * 0.5 + 0.5) * 255;
        o[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const t = new THREE.CanvasTexture(out);
  t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
  t.repeat.set(tex.repeat.x, tex.repeat.y);
  t.anisotropy = Math.max(4, MAX_ANISO);
  t.needsUpdate = true;
  return t;
}

export function makeTextures() {
  const T = {};

  T.wood = toTex(woodCanvas('#d0995f', '#bd8045', '#6a401d', 11));
  T.woodDark = toTex(woodCanvas('#956339', '#81522c', '#482a12', 23, '#e6c496'));
  T.woodLight = toTex(woodCanvas('#e3ad6f', '#d09455', '#8a5a2c', 37, '#fff0d2'));
  T.woodDeck = toTex(deckCanvas(53));
  T.crate = toTex(crateCanvas(67), { repeat: false });

  // 棕榈树皮（横向环纹 + 竖向纤维）
  T.bark = toTex(makeCanvas(256, 512, (ctx, w, h) => {
    const r = rng(77);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#8a5d36'); g.addColorStop(0.35, '#b58551'); g.addColorStop(0.65, '#a67847'); g.addColorStop(1, '#7c522e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 竖向纤维
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(225,190,140,0.20)' : 'rgba(54,32,12,0.28)';
      ctx.lineWidth = 0.8 + r() * 1.6;
      const x = r() * w; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (r() - 0.5) * 10, h); ctx.stroke();
    }
    // 横向环纹（带高光与阴影）
    for (let y = 10; y < h; y += 30 + r() * 14) {
      ctx.strokeStyle = 'rgba(50,28,10,0.62)'; ctx.lineWidth = 4 + r() * 3;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) { const yy = y + Math.sin(x * 0.045 + y) * 4; if (!x) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(244,208,156,0.4)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, y - 5); ctx.lineTo(w, y - 4); ctx.stroke();
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = r() > 0.5 ? '#5d3d1f' : '#e2ba88';
      ctx.globalAlpha = 0.1 + r() * 0.14; ctx.fillRect(r() * w, r() * h, 2, 2 + r() * 5);
    }
  }));

  // 棕榈叶（带透明通道，供漂浮叶片与旧贴图使用）
  T.leaf = toTex(makeCanvas(256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    for (let v = 0.03; v < 0.985; v += 0.022) {
      const t = v;
      const halfW = (w * 0.47) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.02)), 0.5) * (0.82 + 0.18 * Math.sin(t * 60));
      const y = h - t * h;
      const len = halfW * (0.92 + 0.08 * Math.sign(Math.sin(t * 60)));
      const g = ctx.createLinearGradient(cx, y, cx + len, y - 14);
      g.addColorStop(0, '#3f8f33'); g.addColorStop(0.5, '#63b94a'); g.addColorStop(1, '#8fd664');
      ctx.fillStyle = g;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, y + 6);
        ctx.quadraticCurveTo(cx + s * len * 0.55, y - 2, cx + s * len, y - 22);
        ctx.lineTo(cx + s * len * 0.96, y - 6);
        ctx.quadraticCurveTo(cx + s * len * 0.5, y + 2, cx, y - 4);
        ctx.closePath(); ctx.fill();
      }
    }
    const mg = ctx.createLinearGradient(0, 0, 0, h);
    mg.addColorStop(0, '#38742c'); mg.addColorStop(0.5, '#69b246'); mg.addColorStop(1, '#38742c');
    ctx.strokeStyle = mg; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, h - 4); ctx.lineTo(cx, 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(214,242,168,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, h - 8); ctx.lineTo(cx, 14); ctx.stroke();
  }), { repeat: false });

  // 草丛（透明底）
  T.grassBlade = toTex(grassBladeCanvas(19), { repeat: false });

  // 沙子
  T.sand = toTex(makeCanvas(512, 512, (ctx, w, h) => {
    const r = rng(5);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#efdcab'); g.addColorStop(0.5, '#e5cf98'); g.addColorStop(1, '#efdcab');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 11; i++) {
      ctx.strokeStyle = 'rgba(178,146,92,0.24)'; ctx.lineWidth = 2 + r() * 2.4;
      ctx.beginPath();
      const y0 = r() * h;
      for (let x = 0; x <= w; x += 24) {
        const yy = y0 + Math.sin((x / w) * Math.PI * 2 + i * 1.7) * 16 + Math.sin((x / w) * Math.PI * 6 + i) * 4;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = r() > 0.5 ? '#fff4d6' : '#b0904f';
      ctx.globalAlpha = 0.12 + r() * 0.22;
      const s = 1 + r() * 2.4;
      ctx.fillRect(r() * w, r() * h, s, s);
    }
  }));
  T.sand.repeat.set(5, 5);

  // 地形细节（灰度乘法贴图）：大块色斑 + 细碎草叶笔触
  T.ground = toTex(makeCanvas(512, 512, (ctx, w, h) => {
    const r = rng(91);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = r() > 0.45 ? '#e2e2e2' : '#f6f6f6';
      ctx.globalAlpha = 0.42;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 16 + r() * 60, 12 + r() * 34, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    // 细碎草笔触
    ctx.lineCap = 'round';
    for (let i = 0; i < 2400; i++) {
      const x = r() * w, y = r() * h;
      ctx.strokeStyle = r() > 0.5 ? '#cfcfcf' : '#ffffff';
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 5, y - 3 - r() * 5); ctx.stroke();
    }
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = r() > 0.5 ? '#d6d6d6' : '#ffffff';
      ctx.globalAlpha = 0.3;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
  }));
  T.ground.repeat.set(4, 4);

  // 岩石
  T.rock = toTex(makeCanvas(512, 512, (ctx, w, h) => {
    const r = rng(41);
    ctx.fillStyle = '#9aa0a2'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = r() > 0.5 ? '#b5bab8' : '#7c8285';
      ctx.globalAlpha = 0.22 + r() * 0.22;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 16 + r() * 70, 10 + r() * 40, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    // 暖色风化斑
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = '#b39a7a'; ctx.globalAlpha = 0.1 + r() * 0.14;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 12 + r() * 44, 8 + r() * 24, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    // 裂缝
    for (let i = 0; i < 12; i++) {
      ctx.strokeStyle = 'rgba(58,64,68,0.6)'; ctx.lineWidth = 1.5 + r() * 2.4;
      ctx.beginPath();
      let x = r() * w, y = r() * h; ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 80; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = r() > 0.5 ? '#ffffff' : '#454c50';
      ctx.globalAlpha = 0.06 + r() * 0.1;
      ctx.fillRect(r() * w, r() * h, 2 + r() * 2, 2 + r() * 2);
    }
  }));

  // 金属（带锈迹与划痕）
  T.metal = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    const r = rng(63);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#a7b1b9'); g.addColorStop(0.5, '#8a97a3'); g.addColorStop(1, '#a1acb4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(240,246,250,0.4)' : 'rgba(52,62,72,0.4)';
      ctx.lineWidth = 1;
      const y = r() * h, x = r() * w;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20 + r() * 70, y + (r() - 0.5) * 10); ctx.stroke();
    }
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = '#b4633a'; ctx.globalAlpha = 0.1 + r() * 0.34;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 6 + r() * 26, 4 + r() * 16, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }));

  // 塑料桶（带竖向高光与加强筋）
  T.barrel = toTex(makeCanvas(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#255a99'); g.addColorStop(0.25, '#3f7fc9'); g.addColorStop(0.45, '#5b9ee6'); g.addColorStop(0.7, '#3a79c2'); g.addColorStop(1, '#235490');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 加强筋
    for (const y of [44, 118, 192]) {
      ctx.fillStyle = 'rgba(14,40,78,0.45)'; ctx.fillRect(0, y, w, 10);
      ctx.fillStyle = 'rgba(190,224,255,0.45)'; ctx.fillRect(0, y + 10, w, 5);
    }
    // 标签白带
    ctx.fillStyle = 'rgba(240,248,255,0.92)'; ctx.fillRect(0, 76, w, 30);
    ctx.fillStyle = 'rgba(40,90,150,0.55)'; ctx.fillRect(30, 84, 70, 14);
    ctx.fillStyle = 'rgba(40,90,150,0.4)'; ctx.fillRect(120, 84, 46, 14);
    const r = rng(3);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = r() > 0.5 ? '#e8f2ff' : '#1e4a80'; ctx.globalAlpha = 0.08 + r() * 0.14;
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

  // 法线贴图（木纹/甲板/岩石/沙地/金属/树皮/地面/箱子/木桶），提升写实光照层次
  T.woodN = normalFromTex(T.wood, 2.0, 512);
  T.woodDarkN = normalFromTex(T.woodDark, 2.0);
  T.woodLightN = normalFromTex(T.woodLight, 2.0);
  T.woodDeckN = normalFromTex(T.woodDeck, 2.4, 512);
  T.crateN = normalFromTex(T.crate, 2.2);
  T.barkN = normalFromTex(T.bark, 2.0);
  T.sandN = normalFromTex(T.sand, 1.6);
  T.groundN = normalFromTex(T.ground, 1.8);
  T.rockN = normalFromTex(T.rock, 2.4, 512);
  T.metalN = normalFromTex(T.metal, 1.4);
  T.barrelN = normalFromTex(T.barrel, 1.6);
  return T;
}