// 三维模型构建器：木筏地基、设施、漂浮物、鲨鱼、小岛植被、第一人称手持工具
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function tint(geo, r, g, b) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function xf(geo, o = {}) {
  const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = o;
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  if (x || y || z) geo.translate(x, y, z);
  return geo;
}
function box(w, h, d, o, col) {
  const g = new THREE.BoxGeometry(w, h, d);
  xf(g, o);
  return tint(g, ...(col || [1, 1, 1]));
}
function cyl(rt, rb, h, seg, o, col, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  xf(g, o);
  return tint(g, ...(col || [1, 1, 1]));
}
function sph(r, o, col, ws = 10, hs = 8) {
  const g = new THREE.SphereGeometry(r, ws, hs);
  xf(g, o);
  return tint(g, ...(col || [1, 1, 1]));
}
function merge(list) { return mergeGeometries(list, false); }
function tor(r, tube, o, col, rs = 7, ts = 14) {
  const g = new THREE.TorusGeometry(r, tube, rs, ts);
  xf(g, o || {});
  return tint(g, ...(col || [1, 1, 1]));
}
function ropeWrap(x, y, z, r, col, n = 2, h = 0.07) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(cyl(r, r, h, 10, { x, y: y + (i - (n - 1) / 2) * h * 0.92, z }, col || [1, 0.93, 0.8]));
  return out;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 顶点色三角形拼装工具 ----------
function pushTri(pos, col, a, b, c, ca, cb, cc) {
  pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
}
function pushQuad(pos, col, a, b, c, d, ca, cb, cc, cd) {
  pushTri(pos, col, a, b, c, ca, cb, cc);
  pushTri(pos, col, a, c, d, ca, cc, cd);
}
function makeVCGeo(pos, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function createMaterials(T) {
  const M = {};
  const N2 = (v) => new THREE.Vector2(v, v);
  M.wood = new THREE.MeshStandardMaterial({ map: T.wood, vertexColors: true, roughness: 0.78, metalness: 0.0, normalMap: T.woodN, normalScale: N2(0.55) });
  M.woodDark = new THREE.MeshStandardMaterial({ map: T.woodDark, vertexColors: true, roughness: 0.84, normalMap: T.woodDarkN, normalScale: N2(0.6) });
  M.woodPlain = new THREE.MeshStandardMaterial({ map: T.wood, color: 0xd9a266, roughness: 0.76, normalMap: T.woodN, normalScale: N2(0.5) });
  M.woodLight = new THREE.MeshStandardMaterial({ map: T.woodLight, color: 0xf0c890, roughness: 0.76, normalMap: T.woodLightN, normalScale: N2(0.5) });
  M.woodDeck = new THREE.MeshStandardMaterial({ map: T.woodDeck, vertexColors: true, roughness: 0.68, normalMap: T.woodDeckN, normalScale: N2(0.85) });
  M.crate = new THREE.MeshStandardMaterial({ map: T.crate, roughness: 0.78, normalMap: T.crateN, normalScale: N2(0.7) });
  M.bark = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xf2e2cc, roughness: 0.9, normalMap: T.barkN, normalScale: N2(0.9) });
  M.leaf = new THREE.MeshStandardMaterial({ map: T.leaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, color: 0xffffff });
  M.leafVC = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.58 });
  M.grassBlade = new THREE.MeshStandardMaterial({ map: T.grassBlade, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 });
  M.flowerVC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  M.sand = new THREE.MeshStandardMaterial({ map: T.sand, color: 0xffffff, roughness: 1.0, normalMap: T.sandN, normalScale: N2(0.5) });
  M.rock = new THREE.MeshStandardMaterial({ map: T.rock, color: 0xd2cbc0, roughness: 0.93, flatShading: true, normalMap: T.rockN, normalScale: N2(0.85) });
  M.rockVert = new THREE.MeshStandardMaterial({ map: T.rock, vertexColors: true, roughness: 0.9, flatShading: true, normalMap: T.rockN, normalScale: N2(0.8) });
  M.rockVC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true });
  M.metal = new THREE.MeshStandardMaterial({ map: T.metal, color: 0xcdc9c2, roughness: 0.5, metalness: 0.42, normalMap: T.metalN, normalScale: N2(0.45), envMapIntensity: 0.45 });
  M.metalPlain = new THREE.MeshStandardMaterial({ color: 0xb9b6b0, roughness: 0.46, metalness: 0.42, envMapIntensity: 0.45 });
  M.barrel = new THREE.MeshStandardMaterial({ map: T.barrel, roughness: 0.4, metalness: 0.25, normalMap: T.barrelN, normalScale: N2(0.5), envMapIntensity: 0.9 });
  M.plastic = new THREE.MeshStandardMaterial({ color: 0xf1f6fa, roughness: 0.3 });
  M.plasticBlue = new THREE.MeshStandardMaterial({ color: 0x2f7fd6, roughness: 0.34 });
  M.rope = new THREE.MeshStandardMaterial({ color: 0xc9a468, roughness: 0.95 });
  // 环境反射对粗糙表面保持克制（scene.environment 设置后生效）
  for (const k of ['wood', 'woodDark', 'woodPlain', 'woodLight', 'woodDeck', 'bark']) M[k].envMapIntensity = 0.35;
  M.ropeDark = new THREE.MeshStandardMaterial({ color: 0x8f6d3d, roughness: 1.0 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x2a1a0e, roughness: 1.0 });
  M.hole = new THREE.MeshStandardMaterial({ color: 0x10222e, roughness: 0.9 });
  M.glass = new THREE.MeshPhongMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.24, shininess: 160, depthWrite: false, specular: 0xffffff });
  M.water = new THREE.MeshStandardMaterial({ color: 0x7fc0d6, emissive: 0x0d3342, emissiveIntensity: 0.3, roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.72 });
  M.ember = new THREE.MeshStandardMaterial({ color: 0xff8a36, emissive: 0xff5a14, emissiveIntensity: 1.25, roughness: 1 });
  M.coal = new THREE.MeshStandardMaterial({ color: 0x1d1613, emissive: 0xff4a12, emissiveIntensity: 0.85, roughness: 0.95, flatShading: true });
  M.net = new THREE.MeshStandardMaterial({ map: T.net, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 1, color: 0xe9d2a4 });
  M.terrain = new THREE.MeshStandardMaterial({ map: T.ground, vertexColors: true, roughness: 0.95, normalMap: T.groundN, normalScale: N2(0.6) });
  M.grass = new THREE.MeshStandardMaterial({ color: 0x6fb54c, roughness: 1 });
  M.coconut = new THREE.MeshStandardMaterial({ color: 0x7a4f2c, roughness: 0.85 });
  M.skin = new THREE.MeshStandardMaterial({ color: 0xd9a179, roughness: 0.72 });
  M.cloth = new THREE.MeshStandardMaterial({ color: 0x4d7d88, roughness: 0.92 });
  M.canvas = new THREE.MeshStandardMaterial({ color: 0x8f7550, roughness: 0.96, side: THREE.DoubleSide, normalMap: T.sandN, normalScale: N2(0.35) });
  return M;
}

// ============================================================ 木筏地基（三种破损状态共享几何体）
function tilePlankList(tintVal) {
  const list = [];
  const widths = [0.36, 0.33, 0.37, 0.32, 0.36];
  const gap = 0.045;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  let cursor = -total / 2;
  const tones = [
    [1.05, 1.02, 0.97], [0.93, 0.92, 0.9], [1.02, 0.98, 0.94], [0.9, 0.89, 0.86], [0.99, 0.96, 0.92],
  ];
  const lenJit = [1.0, 0.985, 1.0, 0.99, 0.995];
  for (let i = 0; i < 5; i++) {
    const w = widths[i];
    const x = cursor + w / 2;
    cursor += w + gap;
    const c = tones[i];
    const k = tintVal || 1;
    list.push(box(w, 0.088, 1.94 * lenJit[i], {
      x, y: -0.044, ry: (i % 2 ? 1 : -1) * 0.006, rz: (i === 3 ? 0.008 : 0), z: (i % 2 ? 0.012 : -0.008),
    }, [c[0] * k, c[1] * k, c[2] * k]));
  }
  return list;
}
export function createTileGeometries(M) {
  const fixed = [];
  // 底部横梁（可见于侧面）
  fixed.push(box(1.92, 0.14, 0.18, { y: -0.17, z: -0.56 }, [0.76, 0.7, 0.64]));
  fixed.push(box(1.92, 0.14, 0.18, { y: -0.17, z: 0.0 }, [0.72, 0.66, 0.6]));
  fixed.push(box(1.92, 0.14, 0.18, { y: -0.17, z: 0.56 }, [0.78, 0.72, 0.66]));
  // 纵向穿梁
  for (const sx of [-0.62, 0.62]) fixed.push(box(0.14, 0.12, 1.96, { x: sx, y: -0.19 }, [0.66, 0.6, 0.55]));
  // 浮筒（塑料桶，带绳索）
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.42, 0.42]) {
      fixed.push(cyl(0.28, 0.28, 0.78, 14, { x: sx, y: -0.56, z: sz, rx: Math.PI / 2 }, [0.36, 0.58, 0.86]));
      fixed.push(cyl(0.295, 0.295, 0.07, 14, { x: sx, y: -0.56, z: sz - 0.2, rx: Math.PI / 2 }, [0.22, 0.4, 0.66]));
      fixed.push(cyl(0.295, 0.295, 0.07, 14, { x: sx, y: -0.56, z: sz + 0.2, rx: Math.PI / 2 }, [0.22, 0.4, 0.66]));
    }
  }
  // 角部与边中绑绳（横跨木板的粗绳圈）
  for (const sx of [-0.7, 0, 0.7]) {
    for (const sz of [-0.56, 0.56]) {
      fixed.push(cyl(0.038, 0.038, 0.74, 7, { x: sx, y: 0.022, z: sz, rz: Math.PI / 2 }, [0.98, 0.84, 0.6]));
      fixed.push(cyl(0.046, 0.046, 0.06, 7, { x: sx - 0.26, y: 0.022, z: sz, rz: Math.PI / 2 }, [0.86, 0.72, 0.5]));
      fixed.push(cyl(0.046, 0.046, 0.06, 7, { x: sx + 0.26, y: 0.022, z: sz, rz: Math.PI / 2 }, [0.86, 0.72, 0.5]));
    }
  }
  // 钉帽（每块木板两端）+ 绳结（绑绳交叉点）
  for (const px of [-0.78, -0.39, 0.005, 0.395, 0.78]) {
    for (const pz of [-0.78, 0.78]) fixed.push(cyl(0.021, 0.021, 0.014, 6, { x: px, y: 0.004, z: pz }, [0.3, 0.28, 0.26]));
  }
  for (const sx of [-0.7, 0, 0.7]) for (const sz of [-0.56, 0.56]) fixed.push(sph(0.05, { x: sx, y: 0.03, z: sz }, [0.92, 0.8, 0.6], 8, 6));
  const hole = box(0.86, 0.03, 1.9, { y: -0.115 }, [1, 1, 1]);
  const geos = {};
  const keeps = { intact: [0, 1, 2, 3, 4], bite1: [0, 1, 2, 4], bite2: [0, 2, 4] };
  for (const key of Object.keys(keeps)) {
    const allPlanks = tilePlankList();
    const planks = keeps[key].map((i) => allPlanks[i]);
    const parts = [...planks, ...fixed.map((g) => g.clone())];
    if (key !== 'intact') parts.push(hole.clone());
    geos[key] = merge(parts);
  }
  return geos;
}
export function createTileMesh(geos, bites, mat) {
  const key = bites >= 2 ? 'bite2' : bites === 1 ? 'bite1' : 'intact';
  const mesh = new THREE.Mesh(geos[key], mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ============================================================ 设施：净水器 / 烤架 / 收集网
export function makePurifier(M) {
  const g = new THREE.Group();
  const wood = [];
  // 底座平台 + 两根垫梁 + 面板拼条
  wood.push(box(0.98, 0.09, 0.84, { y: 0.075 }, [0.9, 0.84, 0.78]));
  wood.push(box(0.98, 0.075, 0.075, { y: 0.035, z: -0.33 }, [0.8, 0.74, 0.68]));
  wood.push(box(0.98, 0.075, 0.075, { y: 0.035, z: 0.33 }, [0.82, 0.76, 0.7]));
  wood.push(box(0.3, 0.026, 0.78, { x: -0.3, y: 0.132 }, [1.02, 0.95, 0.88]));
  wood.push(box(0.3, 0.026, 0.78, { x: 0.3, y: 0.132 }, [0.94, 0.88, 0.82]));
  // 四根立柱（略收口的圆木）
  for (const sx of [-0.41, 0.41]) for (const sz of [-0.31, 0.31]) {
    wood.push(cyl(0.036, 0.046, 1.02, 8, { x: sx, y: 0.62, z: sz }, [sx < 0 ? 1.0 : 0.94, 0.93, 0.87]));
  }
  // 顶部横梁框 + 中层横档
  wood.push(box(0.94, 0.075, 0.075, { y: 1.13, z: -0.31 }, [0.96, 0.9, 0.84]));
  wood.push(box(0.94, 0.075, 0.075, { y: 1.13, z: 0.31 }, [1.0, 0.94, 0.88]));
  wood.push(box(0.075, 0.075, 0.68, { x: -0.41, y: 1.13 }, [0.96, 0.9, 0.84]));
  wood.push(box(0.075, 0.075, 0.68, { x: 0.41, y: 1.13 }, [0.96, 0.9, 0.84]));
  wood.push(box(0.88, 0.055, 0.055, { y: 0.3, z: -0.31 }, [0.86, 0.8, 0.74]));
  wood.push(box(0.88, 0.055, 0.055, { y: 0.3, z: 0.31 }, [0.86, 0.8, 0.74]));
  wood.push(box(0.055, 0.055, 0.64, { x: -0.41, y: 0.3 }, [0.86, 0.8, 0.74]));
  wood.push(box(0.055, 0.055, 0.64, { x: 0.41, y: 0.3 }, [0.86, 0.8, 0.74]));
  // 斜撑（背面两根 X 形 + 左右各一根）
  wood.push(box(0.042, 0.92, 0.042, { x: 0, y: 0.7, z: -0.31, rz: 0.72 }, [0.84, 0.78, 0.72]));
  wood.push(box(0.042, 0.92, 0.042, { x: 0, y: 0.7, z: -0.31, rz: -0.72 }, [0.88, 0.82, 0.76]));
  wood.push(box(0.042, 0.86, 0.042, { x: -0.41, y: 0.68, z: 0, rx: 0.62 }, [0.84, 0.78, 0.72]));
  wood.push(box(0.042, 0.86, 0.042, { x: 0.41, y: 0.68, z: 0, rx: -0.62 }, [0.88, 0.82, 0.76]));
  // 内置搁板（三条木板）
  for (let i = -1; i <= 1; i++) wood.push(box(0.66, 0.03, 0.19, { y: 0.2, z: i * 0.21 }, [0.95, 0.88, 0.8]));
  const woodMesh = new THREE.Mesh(merge(wood), M.wood);
  woodMesh.castShadow = true; woodMesh.receiveShadow = true;
  g.add(woodMesh);

  // 关节绑绳（每个节点 3 圈）
  const ropeParts = [];
  for (const sx of [-0.41, 0.41]) for (const sz of [-0.31, 0.31]) {
    ropeParts.push(...ropeWrap(sx, 1.1, sz, 0.062, [1, 0.92, 0.78], 3, 0.05));
    ropeParts.push(...ropeWrap(sx, 0.26, sz, 0.062, [1, 0.92, 0.78], 2, 0.05));
    ropeParts.push(...ropeWrap(sx, 0.33, sz, 0.056, [0.95, 0.86, 0.72], 1, 0.045));
  }
  // 侧边挂着的绳圈
  ropeParts.push(tor(0.1, 0.022, { x: -0.47, y: 0.72, z: 0.1, ry: Math.PI / 2 }, [0.95, 0.86, 0.72], 7, 16));
  ropeParts.push(tor(0.085, 0.02, { x: -0.47, y: 0.7, z: 0.1, ry: Math.PI / 2 }, [0.88, 0.78, 0.62], 7, 16));
  const ropeMesh = new THREE.Mesh(merge(ropeParts), M.rope);
  ropeMesh.castShadow = true; g.add(ropeMesh);

  // 玻璃罐（车削瓶身，圆肩收口）
  const jugPts = [];
  const prof = [[0.0, 0.14], [0.24, 0.14], [0.27, 0.2], [0.275, 0.62], [0.25, 0.74], [0.13, 0.82], [0.125, 0.88], [0.0, 0.88]];
  for (const [r, y] of prof) jugPts.push(new THREE.Vector2(r, y));
  const jugGeo = new THREE.LatheGeometry(jugPts, 24);
  const glass = new THREE.Mesh(jugGeo, M.glass);
  glass.position.set(0, 0.13, 0);
  g.add(glass);
  // 罐口金属环 + 罐身箍环
  const rim1 = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.02, 8, 22), M.metalPlain);
  rim1.rotation.x = Math.PI / 2; rim1.position.set(0, 1.01, 0); g.add(rim1);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.279, 0.011, 6, 26), M.metalPlain);
  band.rotation.x = Math.PI / 2; band.position.set(0, 0.62, 0); g.add(band);
  // 内部水柱
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.24, 0.6, 20), M.water);
  water.position.set(0, 0.13 + 0.32, 0); water.scale.y = 0.02; water.userData.baseY = 0.45;
  g.add(water);
  // 漏斗（内外双面）+ 边沿 + 漏嘴
  const funnelMat = M.metalPlain.clone();
  funnelMat.side = THREE.DoubleSide;
  funnelMat.color = new THREE.Color(0xa9b7c0);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.14, 0.28, 24, 1, true), funnelMat);
  funnel.position.set(0, 1.0, 0);
  funnel.castShadow = true; g.add(funnel);
  const funnelRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 26), M.metalPlain);
  funnelRim.rotation.x = Math.PI / 2; funnelRim.position.set(0, 1.14, 0); g.add(funnelRim);
  const funnelIn = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.12, 0.2, 20, 1, true), funnelMat);
  funnelIn.position.set(0, 1.03, 0); g.add(funnelIn);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.16, 12), M.metalPlain);
  spout.position.set(0, 0.9, 0); g.add(spout);
  // 滤布/滤芯（漏斗内）
  const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.13, 0.06, 18), M.canvas);
  filter.position.set(0, 1.01, 0); g.add(filter);

  // 炉膛：石砌炉圈 + 炭块 + 铁栅 + 余烬
  const fireParts = [];
  const fr = mulberry(41);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = 0.07 + fr() * 0.022;
    fireParts.push(tint(new THREE.DodecahedronGeometry(s, 0), 0.17 + fr() * 0.07, 0.16 + fr() * 0.06, 0.145 + fr() * 0.05)
      .rotateY(fr() * 3).translate(Math.cos(a) * 0.15, 0.215 + fr() * 0.03, 0.38 + Math.sin(a) * 0.13));
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 2.1;
    fireParts.push(tint(new THREE.DodecahedronGeometry(0.045, 0), 0.19 + fr() * 0.06, 0.175 + fr() * 0.05, 0.155 + fr() * 0.045)
      .rotateY(fr() * 3).translate(Math.cos(a) * 0.09, 0.255, 0.38 + Math.sin(a) * 0.07));
  }
  const firebox = new THREE.Mesh(merge(fireParts), M.rockVC);
  firebox.castShadow = true; firebox.receiveShadow = true; g.add(firebox);
  // 炉内炭块（不发光）
  const charParts = [];
  for (let i = 0; i < 4; i++) charParts.push(tint(new THREE.DodecahedronGeometry(0.035 + fr() * 0.012, 0), 0.24, 0.2, 0.18).translate(-0.07 + i * 0.05, 0.245, 0.39 + (i % 2) * 0.03));
  const charMail = new THREE.Mesh(merge(charParts), M.rockVC); g.add(charMail);
  // 炉门铁栅（3 竖 + 1 横）
  const grateParts = [];
  for (let i = -1; i <= 1; i++) grateParts.push(box(0.016, 0.16, 0.016, { x: i * 0.055, y: 0.215, z: 0.515 }, [0.9, 0.93, 0.96]));
  grateParts.push(box(0.15, 0.016, 0.016, { y: 0.29, z: 0.515 }, [0.9, 0.93, 0.96]));
  grateParts.push(box(0.15, 0.016, 0.016, { y: 0.14, z: 0.515 }, [0.9, 0.93, 0.96]));
  const grateMesh = new THREE.Mesh(merge(grateParts), M.metal); g.add(grateMesh);
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.1, 14), M.ember.clone());
  ember.position.set(0, 0.24, 0.517); ember.visible = false; g.add(ember);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.2), M.woodPlain);
  lid.position.set(0, 0.345, 0.38); lid.rotation.y = 0.04; lid.castShadow = true; g.add(lid);

  // 侧面铜管 + 阀门轮
  const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 16, Math.PI), M.metalPlain);
  pipe.position.set(-0.43, 0.52, 0); pipe.rotation.y = Math.PI / 2; g.add(pipe);
  const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 10), M.metalPlain);
  pipe2.position.set(-0.43, 0.69, 0); g.add(pipe2);
  const valve = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), M.metalPlain);
  valve.position.set(-0.43, 0.78, 0.05); valve.rotation.y = Math.PI / 2; g.add(valve);

  // 接水木桶（带两道铁箍和提手）
  const bucketParts = [
    cyl(0.105, 0.085, 0.16, 14, { x: 0.24, y: 0.23, z: 0.2 }, [0.98, 0.9, 0.8], true),
    cyl(0.088, 0.088, 0.02, 14, { x: 0.24, y: 0.16, z: 0.2 }, [0.9, 0.82, 0.72]),
    tor(0.1, 0.012, { x: 0.24, y: 0.29, z: 0.2, rx: Math.PI / 2 }, [0.78, 0.8, 0.82], 6, 16),
    tor(0.09, 0.012, { x: 0.24, y: 0.19, z: 0.2, rx: Math.PI / 2 }, [0.78, 0.8, 0.82], 6, 16),
    tor(0.095, 0.011, { x: 0.24, y: 0.31, z: 0.2, rx: 0.1, rz: 0.02 }, [0.95, 0.86, 0.72], 6, 16, 10),
  ];
  const bucket = new THREE.Mesh(merge(bucketParts), M.wood);
  bucket.castShadow = true; g.add(bucket);

  // 左侧挂着的帆布
  const clothGeo = new THREE.PlaneGeometry(0.36, 0.56, 6, 8);
  const cpos = clothGeo.attributes.position;
  for (let i = 0; i < cpos.count; i++) {
    const x = cpos.getX(i), y = cpos.getY(i);
    cpos.setZ(i, Math.sin(x * 14 + y * 4) * 0.03 + Math.sin(y * 9) * 0.02);
    cpos.setX(i, x + Math.sin(y * 6) * 0.02);
  }
  clothGeo.computeVertexNormals();
  const cloth = new THREE.Mesh(clothGeo, M.canvas);
  cloth.position.set(-0.488, 0.68, 0.06); cloth.rotation.y = -Math.PI / 2;
  cloth.castShadow = true; g.add(cloth);

  g.userData = { water, ember, firebox };
  return g;
}

export function makeGrill(M) {
  const g = new THREE.Group();
  const parts = [];
  // 四条腿（微外撇）+ 上下框 + X 斜撑
  const legs = [[-0.4, -0.28, 0.05, 0.05], [0.4, -0.28, -0.05, 0.05], [-0.4, 0.28, 0.05, -0.05], [0.4, 0.28, -0.05, -0.05]];
  for (const [x, z, rz, rx] of legs) parts.push(cyl(0.032, 0.046, 0.78, 9, { x, y: 0.38, z, rz, rx }, [0.86, 0.78, 0.7]));
  parts.push(box(0.92, 0.07, 0.07, { y: 0.75, z: -0.29 }, [0.94, 0.87, 0.8]));
  parts.push(box(0.92, 0.07, 0.07, { y: 0.75, z: 0.29 }, [0.98, 0.9, 0.84]));
  parts.push(box(0.07, 0.07, 0.64, { x: -0.42, y: 0.75 }, [0.94, 0.87, 0.8]));
  parts.push(box(0.07, 0.07, 0.64, { x: 0.42, y: 0.75 }, [0.94, 0.87, 0.8]));
  parts.push(box(0.86, 0.055, 0.055, { y: 0.22, z: -0.29 }, [0.84, 0.76, 0.68]));
  parts.push(box(0.86, 0.055, 0.055, { y: 0.22, z: 0.29 }, [0.84, 0.76, 0.68]));
  parts.push(box(0.055, 0.055, 0.6, { x: -0.4, y: 0.22 }, [0.84, 0.76, 0.68]));
  parts.push(box(0.055, 0.055, 0.6, { x: 0.4, y: 0.22 }, [0.84, 0.76, 0.68]));
  // 左右 + 背面斜撑
  parts.push(box(0.042, 0.66, 0.042, { x: -0.41, y: 0.48, z: -0.28, rx: 0.72 }, [0.82, 0.74, 0.66]));
  parts.push(box(0.042, 0.66, 0.042, { x: -0.41, y: 0.48, z: 0.28, rx: -0.72 }, [0.82, 0.74, 0.66]));
  parts.push(box(0.042, 0.66, 0.042, { x: 0.41, y: 0.48, z: -0.28, rx: 0.72 }, [0.82, 0.74, 0.66]));
  parts.push(box(0.042, 0.66, 0.042, { x: 0.41, y: 0.48, z: 0.28, rx: -0.72 }, [0.82, 0.74, 0.66]));
  parts.push(box(0.82, 0.042, 0.042, { y: 0.48, z: -0.3, rz: 0.72 }, [0.8, 0.72, 0.64]));
  parts.push(box(0.82, 0.042, 0.042, { y: 0.48, z: -0.3, rz: -0.72 }, [0.82, 0.74, 0.66]));
  // 右侧小搁板 + 支架
  parts.push(box(0.24, 0.032, 0.56, { x: 0.57, y: 0.56 }, [1.0, 0.92, 0.84]));
  parts.push(box(0.032, 0.032, 0.5, { x: 0.47, y: 0.5, rz: 0.7 }, [0.86, 0.78, 0.7]));
  parts.push(box(0.032, 0.032, 0.5, { x: 0.66, y: 0.5, rz: -0.7 }, [0.86, 0.78, 0.7]));
  const woodMesh = new THREE.Mesh(merge(parts), M.wood);
  woodMesh.castShadow = true; woodMesh.receiveShadow = true;
  g.add(woodMesh);

  // 关节绑绳
  const ropeParts = [];
  for (const sx of [-0.42, 0.42]) for (const sz of [-0.29, 0.29]) {
    ropeParts.push(...ropeWrap(sx, 0.73, sz, 0.058, [1, 0.92, 0.78], 3, 0.045));
    ropeParts.push(...ropeWrap(sx, 0.23, sz, 0.054, [1, 0.92, 0.78], 2, 0.045));
  }
  const ropeMesh = new THREE.Mesh(merge(ropeParts), M.rope);
  ropeMesh.castShadow = true; g.add(ropeMesh);

  // 石灶（两圈大小石块）
  const stones = [];
  const sr = mulberry(31);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const s = 0.12 + sr() * 0.045;
    stones.push(tint(new THREE.DodecahedronGeometry(s, 1), 0.18 + sr() * 0.08, 0.165 + sr() * 0.07, 0.15 + sr() * 0.06).rotateY(sr() * 3).translate(Math.cos(a) * 0.3, 0.12 + sr() * 0.03, Math.sin(a) * 0.24));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.8;
    stones.push(tint(new THREE.DodecahedronGeometry(0.065, 0), 0.15 + sr() * 0.07, 0.14 + sr() * 0.06, 0.125 + sr() * 0.05).rotateY(sr() * 3).translate(Math.cos(a) * 0.22, 0.085, Math.sin(a) * 0.17));
  }
  const stoneMesh = new THREE.Mesh(merge(stones), M.rockVC);
  stoneMesh.castShadow = true; stoneMesh.receiveShadow = true; g.add(stoneMesh);

  // 炭火床 + 两根焦木
  const coals = [];
  const cr = mulberry(57);
  for (let i = 0; i < 16; i++) {
    const a = cr() * 6.28, d = cr() * 0.22;
    coals.push(tint(new THREE.DodecahedronGeometry(0.04 + cr() * 0.025, 0), 0.3 + cr() * 0.1, 0.26 + cr() * 0.08, 0.22 + cr() * 0.06).rotateY(cr() * 3).translate(Math.cos(a) * d, 0.1 + cr() * 0.03, Math.sin(a) * d * 0.8));
  }
  coals.push(tint(new THREE.CylinderGeometry(0.03, 0.036, 0.3, 7).toNonIndexed(), 0.3, 0.26, 0.22).rotateZ(Math.PI / 2).rotateY(0.4).translate(0.02, 0.115, 0.04));
  coals.push(tint(new THREE.CylinderGeometry(0.026, 0.032, 0.26, 7).toNonIndexed(), 0.26, 0.22, 0.2).rotateZ(Math.PI / 2).rotateY(-0.5).translate(-0.03, 0.14, -0.06));
  const coalMat = M.coal.clone(); coalMat.emissiveIntensity = 0.0;
  const coalMesh = new THREE.Mesh(merge(coals), coalMat);
  coalMesh.visible = false; g.add(coalMesh);

  // 烤炉框 + 烤网（纵横铁丝 + 外框 + 提手）
  const grateParts = [
    box(0.92, 0.09, 0.66, { y: 0.67 }, [0.52, 0.56, 0.6]),
    box(0.95, 0.055, 0.07, { y: 0.765, z: -0.32 }, [0.94, 0.96, 0.98]),
    box(0.95, 0.055, 0.07, { y: 0.765, z: 0.32 }, [0.94, 0.96, 0.98]),
    box(0.07, 0.055, 0.66, { x: -0.46, y: 0.765 }, [0.94, 0.96, 0.98]),
    box(0.07, 0.055, 0.66, { x: 0.46, y: 0.765 }, [0.94, 0.96, 0.98]),
  ];
  for (let i = 0; i < 11; i++) grateParts.push(box(0.022, 0.022, 0.62, { x: -0.4 + i * 0.08, y: 0.762 }, [0.88, 0.9, 0.93]));
  for (let i = 0; i < 5; i++) grateParts.push(box(0.86, 0.018, 0.018, { y: 0.748, z: -0.24 + i * 0.12 }, [0.84, 0.86, 0.9]));
  const grate = new THREE.Mesh(merge(grateParts), M.metal);
  grate.castShadow = true; g.add(grate);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.019, 8, 16, Math.PI), M.metalPlain);
  handle.position.set(0.5, 0.765, 0); handle.rotation.set(0, Math.PI / 2, -Math.PI / 2); g.add(handle);
  const handleGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8), M.woodDark);
  handleGrip.position.set(0.56, 0.845, 0); handleGrip.castShadow = true; g.add(handleGrip);

  const ember = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.42), M.ember.clone());
  ember.position.set(0, 0.6, 0); ember.visible = false; g.add(ember);

  const slots = [new THREE.Object3D(), new THREE.Object3D(), new THREE.Object3D()];
  const sx = [-0.26, 0, 0.26];
  slots.forEach((s, i) => { s.position.set(sx[i], 0.8, 0); g.add(s); });
  g.userData = { ember, slots, foodMeshes: [null, null, null], coal: coalMesh, coalMat };
  return g;
}

export function makeFoodMesh(itemId, M) {
  let mesh;
  if (itemId === 'raw_fish') {
    // 小鱼：鱼身 + 尾鳍 + 背鳍
    const parts = [];
    const body = new THREE.SphereGeometry(0.09, 10, 7); body.scale(2.0, 0.62, 0.72);
    parts.push(tint(body, 0.55, 0.82, 1.05));
    const tail = new THREE.ConeGeometry(0.07, 0.12, 4); tail.scale(1, 1, 0.28); tail.rotateZ(Math.PI / 2); tail.translate(-0.22, 0, 0);
    parts.push(tint(tail, 0.45, 0.7, 0.95));
    const fin = new THREE.ConeGeometry(0.04, 0.08, 3); fin.scale(1, 1, 0.2); fin.translate(0.0, 0.075, 0);
    parts.push(tint(fin, 0.4, 0.66, 0.92));
    const belly = new THREE.SphereGeometry(0.08, 8, 6); belly.scale(1.9, 0.32, 0.66); belly.translate(0.01, -0.035, 0);
    parts.push(tint(belly, 1.0, 1.0, 0.98));
    mesh = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
    mesh.rotation.y = 0.4;
  } else if (itemId === 'raw_shark') {
    const parts = [];
    parts.push(box(0.26, 0.07, 0.17, {}, [0.86, 0.42, 0.46]));
    parts.push(box(0.045, 0.075, 0.175, { x: -0.05 }, [1.0, 0.86, 0.84]));
    parts.push(box(0.045, 0.075, 0.175, { x: 0.05 }, [1.0, 0.86, 0.84]));
    mesh = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }));
  } else if (itemId === 'potato') {
    const geo = new THREE.SphereGeometry(0.09, 10, 7); geo.scale(1.3, 0.85, 1);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd9b46b, roughness: 0.85 }));
  } else if (itemId === 'beet') {
    const parts = [];
    const b = new THREE.SphereGeometry(0.08, 9, 7); b.scale(0.9, 1.15, 0.9); parts.push(tint(b, 0.85, 0.24, 0.36));
    const top = new THREE.ConeGeometry(0.035, 0.1, 6); top.translate(0, 0.12, 0); parts.push(tint(top, 0.45, 0.7, 0.36));
    mesh = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  } else {
    const geo = new THREE.ConeGeometry(0.085, 0.2, 7);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc0485f, roughness: 0.75 }));
  }
  mesh.castShadow = true;
  return mesh;
}
export function setFoodMeshState(mesh, state) {
  if (!mesh) return;
  const c = state === 0 ? 0xffffff : state === 1 ? 0xd08a48 : 0x4a382c;
  mesh.material.color.setHex(c);
}

export function makeNet(M) {
  const g = new THREE.Group();
  const woodParts = [
    // 两根立柱（圆木带收口）+ 顶梁 + 底梁
    cyl(0.05, 0.06, 1.34, 9, { x: -0.64, y: 0.68, z: -0.3 }, [0.98, 0.92, 0.86]),
    cyl(0.05, 0.06, 1.34, 9, { x: 0.64, y: 0.68, z: -0.3 }, [1.02, 0.96, 0.9]),
    sph(0.062, { x: -0.64, y: 1.36, z: -0.3 }, [0.94, 0.88, 0.82], 9, 7),
    sph(0.062, { x: 0.64, y: 1.36, z: -0.3 }, [0.94, 0.88, 0.82], 9, 7),
    cyl(0.045, 0.045, 1.44, 9, { y: 1.3, z: -0.3, rz: Math.PI / 2 }, [0.98, 0.92, 0.86]),
    cyl(0.042, 0.042, 1.4, 9, { y: 0.14, z: -0.3, rz: Math.PI / 2 }, [0.9, 0.84, 0.78]),
    // 前后斜撑
    box(0.055, 0.98, 0.055, { x: -0.61, y: 0.66, z: 0.04, rx: 0.66 }, [0.86, 0.8, 0.74]),
    box(0.055, 0.98, 0.055, { x: 0.61, y: 0.66, z: 0.04, rx: -0.66 }, [0.86, 0.8, 0.74]),
    // 底部托板
    box(1.3, 0.04, 0.44, { y: 0.16, z: -0.27 }, [0.95, 0.88, 0.82]),
    box(0.08, 0.05, 0.5, { x: -0.62, y: 0.155, z: -0.27 }, [0.82, 0.76, 0.7]),
    box(0.08, 0.05, 0.5, { x: 0.62, y: 0.155, z: -0.27 }, [0.86, 0.8, 0.74]),
  ];
  const woodMesh = new THREE.Mesh(merge(woodParts), M.wood);
  woodMesh.castShadow = true; woodMesh.receiveShadow = true; g.add(woodMesh);

  // 绑绳 + 红色浮标 + 挂绳
  const ropeParts = [];
  for (const sx of [-0.64, 0.64]) {
    ropeParts.push(...ropeWrap(sx, 1.26, -0.3, 0.068, [1, 0.92, 0.78], 3, 0.045));
    ropeParts.push(...ropeWrap(sx, 0.17, -0.3, 0.068, [1, 0.92, 0.78], 2, 0.045));
    const buoy = new THREE.SphereGeometry(0.075, 10, 8); buoy.translate(sx + (sx < 0 ? -0.05 : 0.05), 1.2, -0.2);
    ropeParts.push(tint(buoy, 0.92, 0.38, 0.22));
  }
  // 网兜系绳（把网挂到顶梁上）
  for (const x of [-0.36, 0, 0.36]) ropeParts.push(cyl(0.014, 0.014, 0.16, 6, { x, y: 1.22, z: -0.3 }, [0.95, 0.86, 0.72]));
  const ropeMesh = new THREE.Mesh(merge(ropeParts), new THREE.MeshStandardMaterial({ color: 0xc9a468, vertexColors: true, roughness: 0.95 }));
  ropeMesh.castShadow = true; g.add(ropeMesh);

  // 网兜：两片弯曲网面（上宽下窄的兜形）
  const netGeo = new THREE.PlaneGeometry(1.2, 1.02, 10, 8);
  const pos = netGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const k = (y + 0.51) / 1.02;
    const sag = Math.sin(k * Math.PI);
    pos.setZ(i, -0.12 - sag * 0.36);
    pos.setX(i, x * (0.86 + 0.14 * k));
    pos.setY(i, y + sag * -0.03);
  }
  netGeo.computeVertexNormals();
  const net1 = new THREE.Mesh(netGeo, M.net);
  net1.position.set(0, 0.7, 0.02); g.add(net1);
  const net2 = new THREE.Mesh(netGeo, M.net);
  net2.rotation.y = Math.PI;
  net2.position.set(0, 0.7, -0.62); g.add(net2);
  // 网底
  const bottomGeo = new THREE.PlaneGeometry(1.06, 0.34, 6, 2);
  const bpos = bottomGeo.attributes.position;
  for (let i = 0; i < bpos.count; i++) bpos.setY(i, bpos.getY(i) - Math.cos(bpos.getX(i) * 1.1) * 0.03);
  bottomGeo.computeVertexNormals();
  const net3 = new THREE.Mesh(bottomGeo, M.net);
  net3.rotation.x = -Math.PI / 2; net3.position.set(0, 0.26, -0.3); g.add(net3);

  // 网中捕获物
  const bundle = new THREE.Group();
  const bp = [];
  bp.push(box(0.5, 0.09, 0.2, { x: -0.06, y: 0.1, ry: 0.3 }, [1, 0.95, 0.88]));
  bp.push(box(0.42, 0.08, 0.18, { x: 0.1, y: 0.16, ry: -0.25, rz: 0.1 }, [0.92, 0.86, 0.78]));
  bp.push(box(0.16, 0.2, 0.16, { x: -0.02, y: 0.2, z: 0.02, ry: 0.5 }, [0.6, 0.76, 0.92]));
  const bm = new THREE.Mesh(merge(bp), new THREE.MeshStandardMaterial({ map: M.wood.map || null, vertexColors: true, roughness: 0.85 }));
  bundle.add(bm);
  bundle.position.set(0, 0.36, -0.3);
  bundle.visible = false; bundle.castShadow = true;
  g.add(bundle);
  g.userData = { bundle };
  return g;
}

export function makeStructure(type, M) {
  let g;
  if (type === 'purifier') g = makePurifier(M);
  else if (type === 'grill') g = makeGrill(M);
  else if (type === 'net') g = makeNet(M);
  else g = new THREE.Group();
  g.userData.type = type;
  return g;
}

// ============================================================ 漂浮物
function lathe(profile, seg = 16) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, seg);
}
export function makeDebris(type, M, T) {
  const g = new THREE.Group();
  const rnd = mulberry(type.length * 977 + Math.floor(Math.random() * 1e6));
  if (type === 'plank') {
    const parts = [
      box(1.38, 0.075, 0.3, { ry: 0.1 }, [1.0, 0.96, 0.92]),
      box(1.02, 0.065, 0.25, { x: 0.14, y: 0.085, z: 0.2, ry: -0.16 }, [0.88, 0.82, 0.76]),
      box(0.9, 0.06, 0.2, { x: -0.1, y: -0.05, z: -0.2, ry: 0.08 }, [0.8, 0.74, 0.68]),
    ];
    const m = new THREE.Mesh(merge(parts), M.wood);
    m.position.y = 0.04; m.castShadow = true;
    g.add(m);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12), M.rope);
    knot.position.set(0.2, 0.07, 0.02); knot.rotation.set(Math.PI / 2, 0, 0.4); knot.scale.set(1.4, 0.9, 1);
    g.add(knot);
  } else if (type === 'plastic') {
    // 漂流塑料瓶 + 塑料罐（半沉在水里）
    const bPts = [[0.0, 0.0], [0.075, 0.0], [0.085, 0.02], [0.085, 0.26], [0.07, 0.32], [0.035, 0.36], [0.035, 0.42], [0.0, 0.42]];
    const bottle = new THREE.Mesh(lathe(bPts, 14), M.plastic);
    bottle.rotation.set(0, 0.4, Math.PI / 2 - 0.12);
    bottle.position.set(-0.24, 0.055, 0.04); bottle.castShadow = true;
    g.add(bottle);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 10), M.plasticBlue);
    cap.rotation.set(0, 0.4, Math.PI / 2 - 0.12); cap.position.set(-0.46, 0.08, 0.14);
    g.add(cap);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 12, 1, true), M.plasticBlue);
    ring.rotation.set(0, 0.4, Math.PI / 2 - 0.12); ring.position.set(-0.12, 0.058, -0.01);
    g.add(ring);
    // 塑料罐 + 白盖
    const jPts = [[0.0, 0.0], [0.11, 0.0], [0.13, 0.03], [0.13, 0.16], [0.09, 0.2], [0.05, 0.21], [0.05, 0.24], [0.0, 0.24]];
    const jug = new THREE.Mesh(lathe(jPts, 14), M.plastic);
    jug.rotation.set(0.18, 0, Math.PI / 2 + 0.3); jug.position.set(0.14, 0.07, 0.06); jug.castShadow = true;
    g.add(jug);
    const jcap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 10), M.plasticBlue);
    jcap.rotation.set(0.18, 0, Math.PI / 2 + 0.3); jcap.position.set(0.38, 0.15, -0.02);
    g.add(jcap);
  } else if (type === 'palm_leaf') {
    const f = frondGeometry(rnd, { L: 1.7, W: 0.52, pairs: 11, droop: 0.3, rise: 0.12, cols: ['#3d7f2e', '#5aa93f', '#8ccf5a'] });
    const m = new THREE.Mesh(f, M.leafVC);
    m.rotation.set(-Math.PI / 2 + 0.06, 0.4, 0.1);
    m.scale.set(1.25, 1, 1.15);
    m.position.set(0, 0.05, -0.5); m.castShadow = true;
    g.add(m);
  } else if (type === 'scrap') {
    const parts = [
      box(0.62, 0.045, 0.42, { ry: 0.3, rx: 0.08 }, [1, 1, 1]),
      box(0.3, 0.04, 0.2, { x: 0.1, y: 0.04, z: 0.1, ry: 0.6, rz: 0.3 }, [0.85, 0.8, 0.76]),
      cyl(0.055, 0.055, 0.72, 9, { x: 0.08, y: 0.08, z: 0.06, rz: Math.PI / 2, ry: 0.5 }, [0.9, 0.9, 0.9]),
      box(0.16, 0.16, 0.16, { x: -0.2, y: 0.07, z: -0.12, ry: 0.5 }, [0.8, 0.82, 0.84]),
      cyl(0.09, 0.09, 0.05, 9, { x: -0.05, y: 0.05, z: 0.18 }, [0.75, 0.72, 0.68]),
    ];
    const m = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ map: T.metal, vertexColors: true, roughness: 0.46, metalness: 0.7 }));
    m.castShadow = true; g.add(m);
  } else if (type === 'barrel') {
    const pts = [[0.0, 0.0], [0.33, 0.0], [0.41, 0.04], [0.43, 0.24], [0.41, 0.42], [0.43, 0.6], [0.41, 0.78], [0.34, 0.84], [0.0, 0.84]];
    const body = new THREE.Mesh(lathe(pts, 22), M.barrel);
    body.castShadow = true;
    g.add(body);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 22), M.plasticBlue);
    lid.position.y = 0.84; g.add(lid);
    const bung = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), M.plastic);
    bung.position.set(0.14, 0.88, 0.1); g.add(bung);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.032, 7, 24), M.rope);
    rope.rotation.x = Math.PI / 2; rope.position.y = 0.5; g.add(rope);
    g.rotation.set(0.16, 0.2, 0.1);
    g.position.y = -0.22;
  } else if (type === 'crate') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.54, 0.74), M.crate);
    body.position.y = 0.1; body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    const ropes = [];
    for (const sx of [-0.28, 0.28]) {
      const r = new THREE.CylinderGeometry(0.028, 0.028, 0.8, 6);
      r.rotateZ(Math.PI / 2); r.translate(0, 0.06, sx); ropes.push(r);
      const r2 = new THREE.CylinderGeometry(0.028, 0.028, 0.8, 6);
      r2.rotateX(Math.PI / 2); r2.translate(0, 0.06, 0); r2.scale(1, 1, 1);
      if (sx > 0) ropes.push(r2.clone().translate(0, 0, 0));
    }
    const rm = new THREE.Mesh(merge(ropes), M.rope);
    g.add(rm);
    // 箱盖绳索提手
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.026, 6, 12, Math.PI), M.rope);
    handle.position.set(0, 0.39, 0); g.add(handle);
  }
  g.userData.type = type;
  g.userData.radius = { plank: 0.95, plastic: 0.8, palm_leaf: 0.9, scrap: 0.8, barrel: 0.85, crate: 0.85 }[type] || 0.85;
  return g;
}

// ============================================================ 鲨鱼
export function makeShark(M) {
  const grey = new THREE.MeshStandardMaterial({ color: 0x4f6a7d, roughness: 0.52 });
  const greyDark = new THREE.MeshStandardMaterial({ color: 0x3c5466, roughness: 0.58 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xe9eee8, roughness: 0.68 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0xa8444f, roughness: 0.8 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f8f6, roughness: 0.4 });
  const gillMat = new THREE.MeshStandardMaterial({ color: 0x2b3c4a, roughness: 0.7 });

  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  root.add(bodyG);

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), grey);
  body.scale.set(0.5, 0.54, 1.58);
  body.castShadow = true;
  bodyG.add(body);

  const bel = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), belly);
  bel.scale.set(0.43, 0.36, 1.3);
  bel.position.set(0, -0.2, 0.14);
  bodyG.add(bel);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), grey);
  snout.scale.set(0.35, 0.31, 0.7);
  snout.position.set(0, 0.02, 1.42);
  bodyG.add(snout);

  // 背鳍
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(0.52, 0); finShape.quadraticCurveTo(0.4, 0.4, 0.1, 0.84); finShape.quadraticCurveTo(0.02, 0.32, 0, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.08, bevelEnabled: false });
  finGeo.translate(-0.2, 0, -0.04);
  finGeo.rotateY(-Math.PI / 2);
  const dorsal = new THREE.Mesh(finGeo, greyDark);
  dorsal.position.set(0, 0.48, -0.06); dorsal.rotation.x = 0.2; dorsal.castShadow = true;
  bodyG.add(dorsal);
  // 小背鳍
  const fin2 = new THREE.ExtrudeGeometry(finShape, { depth: 0.05, bevelEnabled: false });
  fin2.scale(0.34, 0.34, 1);
  fin2.translate(-0.07, 0, -0.02);
  fin2.rotateY(-Math.PI / 2);
  const dorsal2 = new THREE.Mesh(fin2, greyDark);
  dorsal2.position.set(0, 0.36, -1.0); dorsal2.castShadow = true;
  bodyG.add(dorsal2);

  // 胸鳍 + 腹鳍
  const pecGeo = new THREE.ConeGeometry(0.17, 0.82, 4);
  pecGeo.scale(1, 1, 0.3);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(pecGeo, greyDark);
    p.position.set(s * 0.45, -0.22, 0.4); p.rotation.set(0.32, 0, s * -1.12);
    p.castShadow = true; bodyG.add(p);
    const pel = new THREE.Mesh(pecGeo, greyDark);
    pel.scale.set(0.5, 0.55, 0.5);
    pel.position.set(s * 0.26, -0.34, -0.55); pel.rotation.set(0.3, 0, s * -1.25);
    bodyG.add(pel);
  }

  // 尾（尾鳍朝后 -Z）
  const tail = new THREE.Group();
  tail.position.set(0, 0, -1.38);
  bodyG.add(tail);
  const ts = new THREE.Shape();
  ts.moveTo(0, 0); ts.lineTo(0.66, 0.72); ts.quadraticCurveTo(0.32, 0.22, 0.2, 0.02); ts.quadraticCurveTo(0.36, -0.36, 0.62, -0.62); ts.lineTo(0, -0.05); ts.lineTo(-0.05, 0.05);
  const tGeo = new THREE.ExtrudeGeometry(ts, { depth: 0.07, bevelEnabled: false });
  tGeo.translate(0, 0, -0.035);
  tGeo.rotateY(Math.PI / 2);
  const tailFin = new THREE.Mesh(tGeo, greyDark);
  tailFin.position.set(0, 0, 0.1);
  tailFin.castShadow = true;
  tail.add(tailFin);
  // 尾柄小侧鳍
  const keelGeo = new THREE.ConeGeometry(0.05, 0.26, 4);
  keelGeo.rotateX(-Math.PI / 2);
  for (const s of [-1, 1]) {
    const k = new THREE.Mesh(keelGeo, greyDark);
    k.position.set(s * 0.06, 0, -0.16); k.rotation.y = s * 0.4; tail.add(k);
  }

  // 鳃裂
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2 - i * 0.014, 0.022), gillMat);
      gill.position.set(s * 0.405, -0.02, 0.78 - i * 0.075);
      gill.rotation.z = s * -0.12;
      bodyG.add(gill);
    }
  }

  // 嘴 / 下颌
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.2, 1.22);
  bodyG.add(jaw);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), belly);
  lower.scale.set(0.3, 0.1, 0.42);
  lower.position.set(0, -0.04, 0.2);
  jaw.add(lower);
  const mouthIn = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mouthMat);
  mouthIn.scale.set(0.25, 0.075, 0.3);
  mouthIn.position.set(0, 0.06, 0.14);
  jaw.add(mouthIn);
  const toothGeo = new THREE.ConeGeometry(0.03, 0.105, 5);
  for (let i = 0; i < 9; i++) {
    const t = (i - 4) / 4;
    const z = 0.3 - t * t * 0.26;
    const x = t * 0.25;
    const tooth = new THREE.Mesh(toothGeo, whiteMat);
    tooth.position.set(x, 0.155, z);
    jaw.add(tooth);
    const toothUp = tooth.clone();
    toothUp.position.set(x, 0.5, z + 0.02);
    toothUp.rotation.x = Math.PI;
    bodyG.add(toothUp);
  }

  // 眼睛
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0c1014, roughness: 0.15 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), eyeMat);
    eye.position.set(sx * 0.335, 0.15, 0.96);
    bodyG.add(eye);
    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), greyDark);
    brow.scale.set(1, 0.48, 1.35); brow.position.set(sx * 0.325, 0.225, 0.92);
    bodyG.add(brow);
  }

  root.userData = { bodyG, tail, jaw };
  return root;
}

// ============================================================ 棕榈叶（几何小叶）
function frondGeometry(rnd, opt = {}) {
  const {
    L = 2.7, W = 0.62, pairs = 15, droop = 0.95, rise = 0.24,
    cols = ['#3a7d2c', '#57a53c', '#8ccf58'],
  } = opt;
  const pos = [], col = [];
  const cBase = new THREE.Color(cols[0]), cMid = new THREE.Color(cols[1]), cTip = new THREE.Color(cols[2]);
  const spine = (t) => new THREE.Vector3(0, L * (rise * Math.sin(t * 1.9) - droop * 0.36 * t * t), t * L);
  // 中脉（叶轴）
  const ribCol = new THREE.Color('#a8bd60'), ribDark = new THREE.Color('#7c9646');
  let pL = null, pR = null;
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const p = spine(t);
    const w = 0.055 * (1 - t * 0.75) + 0.012;
    const l = p.clone().add(new THREE.Vector3(-w, 0, 0)), r = p.clone().add(new THREE.Vector3(w, 0, 0));
    if (pL) pushQuad(pos, col, pL, pR, r, l, ribCol, ribCol, ribDark, ribDark);
    pL = l; pR = r;
  }
  // 两侧小叶
  const tmp = new THREE.Color();
  for (let i = 0; i < pairs; i++) {
    const t = 0.13 + 0.85 * (i / Math.max(1, pairs - 1));
    const base = spine(t);
    const len = W * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.1 + 0.9 * t)), 0.62) * (0.84 + rnd() * 0.3);
    for (const s of [-1, 1]) {
      const pb = base.clone(); pb.x += s * 0.024;
      const sweep = 0.58 + 0.26 * t;
      const dir = new THREE.Vector3(s * Math.cos(sweep), -0.3 - 0.22 * t - rnd() * 0.12, Math.sin(sweep)).normalize();
      const tip = pb.clone().addScaledVector(dir, len * (0.86 + rnd() * 0.26));
      const mid = pb.clone().addScaledVector(dir, len * 0.5); mid.y -= len * 0.06;
      const wdir = new THREE.Vector3(0, 0.35, 1).normalize();
      const w0 = 0.048, w1 = 0.03;
      const bA = pb.clone().addScaledVector(wdir, w0), bB = pb.clone().addScaledVector(wdir, -w0);
      const mA = mid.clone().addScaledVector(wdir, w1), mB = mid.clone().addScaledVector(wdir, -w1);
      tmp.copy(cBase).lerp(cMid, 0.45 + rnd() * 0.35); const c0 = tmp.clone();
      tmp.copy(cMid).lerp(cTip, 0.2 + rnd() * 0.4); const c1 = tmp.clone();
      tmp.copy(cTip).lerp(cMid, rnd() * 0.25); const c2 = tmp.clone();
      pushTri(pos, col, bA, bB, mB, c0, c0, c1);
      pushTri(pos, col, bA, mB, mA, c0, c1, c1);
      pushTri(pos, col, mA, mB, tip, c1, c1, c2);
    }
  }
  return makeVCGeo(pos, col);
}

export function makePalmTree(M, rnd) {
  const g = new THREE.Group();
  const height = 3.5 + rnd() * 1.3;
  const bendX = (rnd() - 0.5) * 1.15, bendZ = (rnd() - 0.5) * 0.8;
  const segs = 14;
  const trunkParts = [];
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const tm = (t0 + t1) / 2;
    const bx = bendX * tm * tm, bz = bendZ * tm * tm;
    const rB = 0.17 - 0.08 * t0, rT = 0.17 - 0.08 * t1;
    const segH = height / segs;
    const ge = new THREE.CylinderGeometry(rT * 0.96, rB * 1.04, segH * 1.24, 9);
    ge.rotateZ(-Math.atan2(bendX * 2 * tm, height) * 0.6);
    ge.rotateX(Math.atan2(bendZ * 2 * tm, height) * 0.6);
    ge.translate(bx, segH * (i + 0.5), bz);
    trunkParts.push(ge);
  }
  // 根部膨大
  const rootBase = new THREE.SphereGeometry(0.24, 10, 8);
  rootBase.scale(1, 0.55, 1); rootBase.translate(0, 0.02, 0);
  trunkParts.push(rootBase);
  const trunk = new THREE.Mesh(mergeGeometries(trunkParts, false), M.bark);
  trunk.castShadow = true; trunk.receiveShadow = true;
  g.add(trunk);

  const topX = bendX, topZ = bendZ, topY = height;
  const leafParts = [];
  const N = 11 + Math.floor(rnd() * 2);
  for (let i = 0; i < N; i++) {
    const yaw = (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
    const tilt = (i / N) * 0.5 - 0.22 + (rnd() - 0.5) * 0.22; // 外圈更下垂
    const scale = 0.82 + rnd() * 0.34;
    const blade = frondGeometry(rnd, {
      L: 2.65 * scale, W: 0.66 * scale, pairs: 14, droop: 0.95 + rnd() * 0.2, rise: 0.26,
      cols: i % 3 === 0 ? ['#3a7a2b', '#5aa63d', '#95d45e'] : ['#387529', '#52a039', '#86cb55'],
    });
    blade.rotateX(tilt);
    blade.rotateY(yaw);
    blade.translate(topX, topY - 0.05, topZ);
    leafParts.push(blade);
  }
  // 树冠中心新叶（直立嫩叶）
  for (let i = 0; i < 2; i++) {
    const blade = frondGeometry(rnd, { L: 1.5, W: 0.34, pairs: 9, droop: 0.45, rise: 0.9, cols: ['#4f9434', '#7cc454', '#b2e074'] });
    blade.rotateX(-1.0 - i * 0.3); blade.rotateY(i * 2.4 + rnd());
    blade.translate(topX, topY, topZ);
    leafParts.push(blade);
  }
  const leaves = new THREE.Mesh(mergeGeometries(leafParts, false), M.leafVC);
  leaves.castShadow = true;
  g.add(leaves);

  // 椰果串
  const nutParts = [];
  const nuts = 3;
  for (let i = 0; i < nuts; i++) {
    const a = (i / nuts) * 6.28 + rnd();
    nutParts.push(sph(0.145, { x: topX + Math.cos(a) * 0.2, y: topY - 0.2 - rnd() * 0.1, z: topZ + Math.sin(a) * 0.2 }, [1, 1, 1], 9, 7));
    nutParts.push(cyl(0.022, 0.022, 0.1, 5, { x: topX + Math.cos(a) * 0.12, y: topY - 0.1, z: topZ + Math.sin(a) * 0.12 }, [0.9, 0.85, 0.7]));
  }
  const coconuts = new THREE.Mesh(mergeGeometries(nutParts, false), M.coconut);
  coconuts.castShadow = true;
  g.add(coconuts);

  g.userData = { height, topX, topY, topZ, trunk, leaves, coconuts };
  return g;
}

export function makeRock(M, rnd) {
  const g = new THREE.Group();
  const r = 0.55 + rnd() * 0.55;
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const p = geo.attributes.position;
  // 以位置哈希做确定性位移（共享顶点位移一致，不裂缝）
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    const k = 0.78 + (h - Math.floor(h)) * 0.42;
    p.setXYZ(i, x * k, y * k * 0.74, z * k * 0.9);
  }
  geo.computeVertexNormals();
  const nonIdx = geo.toNonIndexed();
  const np = nonIdx.attributes.position;
  const colors = new Float32Array(np.count * 3);
  const c = new THREE.Color();
  for (let f = 0; f < np.count; f += 3) {
    const ay = (np.getY(f) + np.getY(f + 1) + np.getY(f + 2)) / 3;
    const hh = Math.sin(np.getX(f) * 91.7 + np.getZ(f) * 37.3) * 43758.5453;
    const rnd1 = hh - Math.floor(hh);
    if (ay > r * 0.2 && rnd1 > 0.42) c.setRGB(0.34 + rnd1 * 0.12, 0.44 + rnd1 * 0.1, 0.22);
    else {
      const v = 0.52 + rnd1 * 0.2;
      c.setRGB(v * 1.02, v * 0.99, v * 0.95);
    }
    for (let j = 0; j < 3; j++) { colors[(f + j) * 3] = c.r; colors[(f + j) * 3 + 1] = c.g; colors[(f + j) * 3 + 2] = c.b; }
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.deleteAttribute('uv');
  const m = new THREE.Mesh(nonIdx, M.rockVC);
  m.position.y = r * 0.36; m.rotation.y = rnd() * 6.28;
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  // 旁边一块小石头
  const small = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.42, 0), M.rockVC);
  const sc = new Float32Array(small.geometry.attributes.position.count * 3);
  for (let i = 0; i < sc.length; i += 3) { sc[i] = 0.6; sc[i + 1] = 0.6; sc[i + 2] = 0.57; }
  small.geometry.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  small.position.set(r * 0.85, r * 0.16, r * 0.35); small.rotation.y = rnd() * 3; small.castShadow = true;
  g.add(small);
  g.userData = { radius: r };
  return g;
}

export function makePlant(M, rnd, fruitType) {
  const g = new THREE.Group();
  const leafParts = [];
  for (let i = 0; i < 6; i++) {
    const f = frondGeometry(rnd, {
      L: 0.52 + rnd() * 0.24, W: 0.24, pairs: 5, droop: 0.5, rise: 0.6,
      cols: fruitType === 'mango' ? ['#2f6f27', '#4f9b3a', '#7cc257'] : ['#35762c', '#57a13e', '#84c65a'],
    });
    f.rotateX(-0.15 - rnd() * 0.45);
    f.rotateY((i / 6) * Math.PI * 2 + rnd() * 0.4);
    f.translate(0, 0.04, 0);
    leafParts.push(f);
  }
  const foliage = new THREE.Mesh(mergeGeometries(leafParts, false), M.leafVC);
  foliage.castShadow = true;
  g.add(foliage);
  // 果实
  let fcol = 0xe09a55, fy = 0.22, fr = 0.095;
  if (fruitType === 'potato') { fcol = 0xd3ac67; fy = 0.12; fr = 0.08; }
  else if (fruitType === 'beet') { fcol = 0xb8435c; fy = 0.13; fr = 0.085; }
  else if (fruitType === 'mango') { fcol = 0xf2a23a; fy = 0.27; fr = 0.09; }
  const fruitMat = new THREE.MeshStandardMaterial({ color: fcol, roughness: 0.55 });
  const fruit = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(fr * (i === 2 ? 0.8 : 1), 10, 8), fruitMat);
    const a = i * 2.1 + rnd();
    m.position.set(Math.cos(a) * 0.13, fy + (i === 1 ? 0.03 : 0), Math.sin(a) * 0.13);
    m.castShadow = true;
    fruit.add(m);
  }
  g.add(fruit);
  g.userData = { fruit, fruitType, radius: 0.45 };
  return g;
}

// 生成整个小岛的可视组（地形 + 植被 + 装饰）
export function buildIslandVisual({ R, heightAt, seed, M, T }) {
  const rnd = mulberry(seed);
  const group = new THREE.Group();

  // ---------- 地形 ----------
  const seg = 80;
  const size = R * 2.5;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const sandA = new THREE.Color('#f3e4b9'), sandB = new THREE.Color('#e3cc95');
  const grassA = new THREE.Color('#84b858'), grassB = new THREE.Color('#4f8f44');
  const grassDry = new THREE.Color('#b0c066');
  const wet = new THREE.Color('#bfa878');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const n = Math.sin(x * 0.55 + seed) * Math.cos(z * 0.47 - seed * 0.3) * 0.5 + 0.5;
    const n2 = Math.sin(x * 1.3 - seed * 0.7) * Math.cos(z * 1.1 + seed) * 0.5 + 0.5;
    if (h < 0.1) c.copy(wet).lerp(sandB, Math.max(0, h * 5 + 0.35));
    else if (h < 0.6 + n * 0.12) c.copy(sandB).lerp(sandA, n * 0.8 + n2 * 0.2);
    else {
      const g = Math.min(1, Math.max(0, (h - 0.6) / 1.5 * 0.7 + n * 0.28 + n2 * 0.16));
      c.copy(grassA).lerp(grassB, g);
      if (n2 > 0.72) c.lerp(grassDry, 0.28);
    }
    // 近岸微暗（湿沙）
    if (h < 0.28 && h >= 0.1) c.multiplyScalar(0.93 + h * 0.2);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, M.terrain);
  terrain.receiveShadow = true;
  group.add(terrain);

  const colliders = [];
  const occupied = [];
  const free = (x, z, minD) => occupied.every((o) => Math.hypot(o.x - x, o.z - z) > minD) && Math.hypot(x, z) < R * 0.95;

  // ---------- 草丛（合并成一张网格） ----------
  {
    const p = [], cl = [], uv = [];
    const quad = (cx, cy, cz, w, h, yaw, tilt, tintC) => {
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const bx = w / 2, ux = -sinY * bx, uz = cosY * bx; // 垂直于朝向
      const corners = [
        [-bx, 0, 0, 0, 0], [bx, 0, 0, 1, 0], [bx, h, 0, 1, 1], [-bx, h, 0, 0, 1],
      ];
      const out = corners.map(([lx, ly, lz, u, v]) => {
        // 先绕 Z 轴斜一点（tilt），再绕 Y 轴 yaw
        const tx = lx + ly * tilt;
        return [cx + tx * cosY + lz * sinY, cy + ly, cz - tx * sinY + lz * cosY, u, v];
      });
      const order = [0, 1, 2, 0, 2, 3];
      for (const k of order) {
        p.push(out[k][0], out[k][1], out[k][2]);
        uv.push(out[k][3], out[k][4]);
        const shade = 0.72 + out[k][4] * 0.36;
        cl.push(tintC[0] * shade, tintC[1] * shade, tintC[2] * shade);
      }
    };
    const clumpCount = Math.min(150, Math.round(R * R * 1.1));
    for (let i = 0; i < clumpCount; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R * 0.9;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = heightAt(x, z);
      if (h < 0.62) continue;
      const dry = rnd() > 0.82;
      const tintC = dry ? [1.08, 1.02, 0.7] : [0.82 + rnd() * 0.3, 0.95 + rnd() * 0.22, 0.78 + rnd() * 0.16];
      const H = 0.36 + rnd() * 0.34, Wc = 0.46 + rnd() * 0.3;
      const nQ = 2 + (rnd() > 0.5 ? 1 : 0);
      for (let q = 0; q < nQ; q++) quad(x, h - 0.02, z, Wc, H, rnd() * Math.PI, (rnd() - 0.5) * 0.3, tintC);
    }
    if (p.length) {
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      gg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
      gg.computeVertexNormals();
      const gm = new THREE.Mesh(gg, M.grassBlade);
      gm.receiveShadow = true;
      group.add(gm);
    }
  }

  // ---------- 灌木（小棕榈丛） ----------
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, d = (0.22 + rnd() * 0.66) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.66 || !free(x, z, 0.75)) continue;
    const parts = [];
    const nb = 6 + Math.floor(rnd() * 3);
    for (let k = 0; k < nb; k++) {
      const f = frondGeometry(rnd, { L: 0.8 + rnd() * 0.4, W: 0.32, pairs: 7, droop: 0.55, rise: 0.55, cols: ['#33732a', '#4f9a38', '#7bc153'] });
      f.rotateX(-0.1 - rnd() * 0.6);
      f.rotateY((k / nb) * Math.PI * 2 + rnd() * 0.4);
      parts.push(f);
    }
    const bush = new THREE.Mesh(mergeGeometries(parts, false), M.leafVC);
    bush.position.set(x, h - 0.03, z);
    bush.castShadow = true;
    group.add(bush);
    occupied.push({ x, z });
  }

  // ---------- 棕榈树 ----------
  const trees = [];
  for (let tries = 0; tries < 80 && trees.length < 5; tries++) {
    const a = rnd() * Math.PI * 2, d = (0.12 + rnd() * 0.52) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.9 || !free(x, z, 2.2)) continue;
    const tree = makePalmTree(M, rnd);
    tree.position.set(x, h - 0.08, z);
    tree.rotation.y = rnd() * 6.28;
    group.add(tree);
    trees.push({ group: tree, x, z, h });
    colliders.push({ x, z, r: 0.34 });
    occupied.push({ x, z });
  }
  // ---------- 岩石 ----------
  const rocks = [];
  for (let tries = 0; tries < 60 && rocks.length < 3; tries++) {
    const a = rnd() * Math.PI * 2, d = (0.2 + rnd() * 0.55) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.45 || !free(x, z, 1.8)) continue;
    const rock = makeRock(M, rnd);
    rock.position.set(x, h - 0.06, z);
    group.add(rock);
    rocks.push({ group: rock, x, z, h });
    colliders.push({ x, z, r: rock.userData.radius * 0.8 });
    occupied.push({ x, z });
  }
  // ---------- 果丛 ----------
  const plants = [];
  const fruitTypes = ['potato', 'beet', 'mango'];
  for (let tries = 0; tries < 70 && plants.length < 4; tries++) {
    const a = rnd() * Math.PI * 2, d = (0.16 + rnd() * 0.55) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.62 || !free(x, z, 1.25)) continue;
    const plant = makePlant(M, rnd, fruitTypes[plants.length % 3]);
    plant.position.set(x, h, z);
    plant.rotation.y = rnd() * 6.28;
    group.add(plant);
    plants.push({ group: plant, x, z, h, fruitType: plant.userData.fruitType });
    occupied.push({ x, z });
  }
  // ---------- 沙滩物资箱 ----------
  let crate = null;
  for (let tries = 0; tries < 40; tries++) {
    const a = rnd() * Math.PI * 2, d = (0.72 + rnd() * 0.18) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.14 || h > 0.5 || !free(x, z, 1.2)) continue;
    const cm = makeDebris('crate', M, T);
    cm.position.set(x, h - 0.1, z);
    cm.rotation.set(0.05, rnd() * 6.28, 0.04);
    cm.scale.setScalar(1.12);
    group.add(cm);
    crate = { group: cm, x, z, h };
    break;
  }
  // ---------- 装饰：小花 ----------
  const deco = [];
  const flowerCols = [[0.97, 0.82, 0.28], [0.98, 0.94, 0.9], [0.95, 0.52, 0.62], [0.72, 0.55, 0.95]];
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2, d = (0.18 + rnd() * 0.72) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.6) continue;
    const col = flowerCols[Math.floor(rnd() * flowerCols.length)];
    const cnt = 2 + Math.floor(rnd() * 2);
    for (let k = 0; k < cnt; k++) {
      const fx = x + (rnd() - 0.5) * 0.36, fz = z + (rnd() - 0.5) * 0.36;
      const fh = 0.2 + rnd() * 0.14;
      deco.push(cyl(0.012, 0.014, fh, 4, { x: fx, y: h + fh / 2, z: fz }, [0.32, 0.6, 0.28]));
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        deco.push(sph(0.036, { x: fx + Math.cos(pa) * 0.036, y: h + fh + 0.012, z: fz + Math.sin(pa) * 0.036, sy: 0.5 }, col, 5, 4));
      }
      deco.push(sph(0.026, { x: fx, y: h + fh + 0.022, z: fz, sy: 0.7 }, [0.98, 0.76, 0.2], 5, 4));
    }
  }
  if (deco.length) {
    const dm = new THREE.Mesh(mergeGeometries(deco, false), M.flowerVC);
    group.add(dm);
  }

  return { group, terrain, trees, rocks, plants, crate, colliders, occupied };
}

// ============================================================ 第一人称手持工具（含手臂）
function attachHand(g, grip, axis, M) {
  const hand = new THREE.Group();
  const backDir = new THREE.Vector3(0.15, -0.4, 0.48).normalize();
  // 前臂
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.047, 0.34, 10), M.skin);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), backDir);
  arm.position.copy(grip).addScaledVector(backDir, 0.34 * 0.5);
  hand.add(arm);
  // 袖口（卷起的袖管）
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.17, 10), M.cloth);
  sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), backDir);
  sleeve.position.copy(grip).addScaledVector(backDir, 0.37);
  hand.add(sleeve);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 12), M.cloth);
  cuff.quaternion.copy(sleeve.quaternion); cuff.rotateX(Math.PI / 2);
  cuff.position.copy(grip).addScaledVector(backDir, 0.295);
  hand.add(cuff);
  // 手掌
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.skin);
  palm.scale.set(0.95, 0.95, 1.2);
  palm.position.copy(grip);
  palm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis.clone().normalize());
  hand.add(palm);
  // 四指（环绕工具的指环）
  const ax = axis.clone().normalize();
  const qz = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), ax);
  // 以掌为基准的局部坐标
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(qz);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(qz);
  const fingerGeo = new THREE.TorusGeometry(0.027, 0.0135, 6, 12, Math.PI * 1.3);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(fingerGeo, M.skin);
    f.position.copy(grip).addScaledVector(ax, (i - 1.5) * 0.026);
    f.quaternion.copy(qz);
    f.rotateZ(Math.PI * 0.85);
    hand.add(f);
  }
  // 拇指
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), M.skin);
  thumb.scale.set(1.7, 0.9, 1.0);
  thumb.position.copy(grip).addScaledVector(up, 0.036).addScaledVector(ax, 0.02).addScaledVector(side, 0.012);
  thumb.quaternion.copy(qz);
  hand.add(thumb);
  g.add(hand);
}

export function makeHandTools(M, T) {
  const tools = {};
  const metal = new THREE.MeshStandardMaterial({ color: 0xb6b9bc, roughness: 0.46, metalness: 0.55, envMapIntensity: 0.6 });
  const metalWorn = new THREE.MeshStandardMaterial({ color: 0x8e9092, roughness: 0.58, metalness: 0.5, envMapIntensity: 0.5 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.86, map: T.woodDark, normalMap: T.woodDarkN, normalScale: new THREE.Vector2(0.6, 0.6) });
  const handWood = new THREE.MeshStandardMaterial({ color: 0xc08a55, roughness: 0.7, map: T.wood, normalMap: T.woodN, normalScale: new THREE.Vector2(0.55, 0.55) });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.58, map: T.wood, normalMap: T.woodN, normalScale: new THREE.Vector2(0.4, 0.4) });
  const UP = new THREE.Vector3(0, 1, 0);
  const beam = (rTop, rBot, len, a, d, mat) => {
    const dir = d.clone().normalize();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 9), mat);
    mesh.quaternion.setFromUnitVectors(UP, dir);
    mesh.position.copy(a).addScaledVector(dir, len / 2);
    return mesh;
  };
  const ring = (r, tube, pos, dir, mat, seg = 10) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 7, seg), mat);
    m.position.copy(pos);
    if (dir) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    return m;
  };

  // 钩爪（多爪抓钩 + 绳结缠绕）
  {
    const g = new THREE.Group();
    const hand = new THREE.Vector3(0.02, -0.03, 0.0);
    const ropeDir = new THREE.Vector3(-0.08, 0.5, -1);
    const dn = ropeDir.clone().normalize();
    g.add(beam(0.012, 0.015, 0.3, hand, ropeDir, M.rope));
    // 绳身缠绕纹（等距小环）
    for (let i = 1; i <= 5; i++) {
      const p = hand.clone().addScaledVector(dn, i * 0.052);
      const r = ring(0.016, 0.0075, p, dn, M.ropeDark, 9);
      g.add(r);
    }
    const end = hand.clone().addScaledVector(dn, 0.3);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.014, 7, 14), M.rope);
    knot.quaternion.setFromUnitVectors(UP, dn); knot.position.copy(end); g.add(knot);
    for (let i = 0; i < 3; i++) {
      const p = end.clone().addScaledVector(dn, 0.012 + i * 0.016);
      g.add(ring(0.026, 0.011, p, dn, M.ropeDark, 12));
    }
    const hookG = new THREE.Group();
    hookG.position.copy(end).add(new THREE.Vector3(0, -0.05, -0.025));
    // 主钩（粗壮弯钩）
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.017, 10, 30, Math.PI * 1.55), metal);
    hook.rotation.set(0.15, 0.55, 0.5); hookG.add(hook);
    // 钩柄（连接绳结的金属环 + 杆）
    const eye = ring(0.022, 0.009, new THREE.Vector3(0.0, 0.052, 0.0), new THREE.Vector3(0.2, 1, 0.35), metalWorn, 14);
    hookG.add(eye);
    const shank = beam(0.012, 0.015, 0.075, new THREE.Vector3(0.0, 0.028, 0.0), new THREE.Vector3(0.2, 1, 0.3), metalWorn);
    hookG.add(shank);
    // 三枚倒刺
    const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.095, 8), metal);
    tipCone.position.set(0.07, 0.052, 0.01); tipCone.rotation.z = -2.25; hookG.add(tipCone);
    const barb = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.062, 7), metal);
    barb.position.set(-0.052, 0.07, 0.0); barb.rotation.z = 0.55; hookG.add(barb);
    const barb2 = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 6), metalWorn);
    barb2.position.set(-0.066, -0.028, 0.012); barb2.rotation.z = 1.1; hookG.add(barb2);
    g.add(hookG);
    attachHand(g, hand.clone().addScaledVector(dn, 0.02), ropeDir, M);
    g.userData = { tipOffset: new THREE.Vector3(0, 0.16, 0) };
    tools.hook = g;
  }
  // 鱼竿
  {
    const g = new THREE.Group();
    const o = new THREE.Vector3(0.02, -0.12, 0.2);
    const d = new THREE.Vector3(0.05, 0.33, -1);
    const dn = d.clone().normalize();
    g.add(beam(0.007, 0.017, 1.62, o, d, rodMat));
    g.add(beam(0.027, 0.03, 0.3, o, d, darkWood));
    // 握把缠绳
    for (let i = 0; i < 4; i++) {
      const p = o.clone().addScaledVector(dn, 0.06 + i * 0.032);
      g.add(ring(0.022, 0.006, p, dn, M.rope, 10));
    }
    // 导线环（金属圆环）
    for (const t of [0.55, 0.95, 1.35, 1.58]) {
      const p = o.clone().addScaledVector(dn, t);
      const r = ring(0.016 + t * 0.004, 0.0035, p.clone().add(new THREE.Vector3(0, 0.012, 0)), new THREE.Vector3(0.1, 0.4, -1), metalWorn, 12);
      g.add(r);
    }
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.052, 14), metal);
    reel.position.copy(o).addScaledVector(dn, 0.21).add(new THREE.Vector3(-0.038, -0.038, 0.0));
    reel.rotation.set(Math.PI / 2, 0, 0.35); g.add(reel);
    const reelCore = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12), metalWorn);
    reelCore.position.copy(reel.position); reelCore.rotation.copy(reel.rotation); g.add(reelCore);
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.07, 6), metalWorn);
    crank.position.copy(reel.position).add(new THREE.Vector3(-0.02, -0.028, 0.035)); crank.rotation.set(0.5, 0, 0.4); g.add(crank);
    const crane = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.065, 6), metalWorn);
    crane.position.copy(o).addScaledVector(dn, 0.21).add(new THREE.Vector3(-0.02, -0.02, 0)); g.add(crane);
    const tip = new THREE.Object3D();
    tip.position.copy(o).addScaledVector(dn, 1.63);
    g.add(tip);
    attachHand(g, o.clone().addScaledVector(dn, 0.08), d, M);
    g.userData = { tip };
    tools.rod = g;
  }
  // 木矛（削尖木矛头 + 麻绳绑扎）
  {
    const g = new THREE.Group();
    const o = new THREE.Vector3(0.02, -0.06, 0.16);
    const d = new THREE.Vector3(0.03, 0.15, -1);
    const dn = d.clone().normalize();
    g.add(beam(0.014, 0.021, 1.42, o, d, rodMat));
    const tipBase = o.clone().addScaledVector(dn, 1.42);
    const tipWood = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.27, 8), handWood);
    tipWood.position.copy(tipBase).addScaledVector(dn, 0.12);
    tipWood.quaternion.setFromUnitVectors(UP, dn);
    g.add(tipWood);
    // 矛头尖（深色硬木）
    const tipEnd = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.11, 7), darkWood);
    tipEnd.position.copy(tipBase).addScaledVector(dn, 0.25);
    tipEnd.quaternion.setFromUnitVectors(UP, dn);
    g.add(tipEnd);
    // 麻绳绑扎 4 圈
    for (let i = 0; i < 4; i++) {
      const p = tipBase.clone().addScaledVector(dn, -0.075 + i * 0.026);
      const w = ring(0.027, 0.011, p, dn, i % 2 ? M.ropeDark : M.rope, 12);
      g.add(w);
    }
    attachHand(g, o.clone().addScaledVector(dn, 0.22), d, M);
    tools.spear = g;
  }
  // 建造锤（木槌头 + 麻绳缠绕，贴合 Raft 木槌造型）
  {
    const g = new THREE.Group();
    const o = new THREE.Vector3(0.03, -0.1, 0.14);
    const d = new THREE.Vector3(0.02, 0.42, -1);
    const dn = d.clone().normalize();
    g.add(beam(0.019, 0.024, 0.46, o, d, handWood));
    const headG = new THREE.Group();
    headG.position.copy(o).addScaledVector(dn, 0.44);
    headG.quaternion.setFromUnitVectors(UP, dn);
    // 木槌圆柱头（沿 X 轴横置，两端略收口）
    const mallet = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.23, 16), handWood);
    mallet.rotation.z = Math.PI / 2; headG.add(mallet);
    const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.079, 0.024, 16), darkWood);
    capL.rotation.z = Math.PI / 2; capL.position.x = -0.115; headG.add(capL);
    const capR = capL.clone(); capR.position.x = 0.115; headG.add(capR);
    // 槌头缠绳
    for (const x of [-0.065, -0.02, 0.025, 0.07]) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.077, 0.0105, 7, 18), M.rope);
      wrap.rotation.y = Math.PI / 2; wrap.position.x = x; headG.add(wrap);
    }
    // 木柄与槌头连接处的金属箍
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.05, 12), metalWorn);
    collar.position.y = -0.082; headG.add(collar);
    g.add(headG);
    attachHand(g, o.clone().addScaledVector(dn, 0.1), d, M);
    tools.hammer = g;
  }
  for (const k of Object.keys(tools)) { tools[k].visible = false; }
  return tools;
}

export function makeBuildGhost(type, geos, M) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.48, depthWrite: false });
  let mesh;
  if (type === 'foundation') {
    mesh = new THREE.Mesh(geos.intact, mat);
  } else {
    const g = makeStructure(type, M);
    g.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } });
    mesh = g;
  }
  return mesh;
}