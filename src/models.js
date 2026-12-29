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

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createMaterials(T) {
  const M = {};
  M.wood = new THREE.MeshStandardMaterial({ map: T.wood, vertexColors: true, roughness: 0.86, metalness: 0.0 });
  M.woodDark = new THREE.MeshStandardMaterial({ map: T.woodDark, vertexColors: true, roughness: 0.9 });
  M.woodPlain = new THREE.MeshStandardMaterial({ map: T.wood, color: 0xd9a266, roughness: 0.85 });
  M.woodLight = new THREE.MeshStandardMaterial({ map: T.woodLight, color: 0xe7bc83, roughness: 0.85 });
  M.bark = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xcfae8a, roughness: 0.95 });
  M.leaf = new THREE.MeshStandardMaterial({ map: T.leaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: 0xffffff });
  M.sand = new THREE.MeshStandardMaterial({ map: T.sand, color: 0xffffff, roughness: 1.0 });
  M.rock = new THREE.MeshStandardMaterial({ map: T.rock, color: 0xb8c0c4, roughness: 0.95, flatShading: true });
  M.rockVert = new THREE.MeshStandardMaterial({ map: T.rock, vertexColors: true, roughness: 0.92, flatShading: true });
  M.metal = new THREE.MeshStandardMaterial({ map: T.metal, color: 0xc5ced4, roughness: 0.55, metalness: 0.65 });
  M.metalPlain = new THREE.MeshStandardMaterial({ color: 0xaab6be, roughness: 0.5, metalness: 0.7 });
  M.barrel = new THREE.MeshStandardMaterial({ map: T.barrel, roughness: 0.6 });
  M.plastic = new THREE.MeshStandardMaterial({ color: 0xf0f6fa, roughness: 0.55 });
  M.plasticBlue = new THREE.MeshStandardMaterial({ color: 0x3d8ee0, roughness: 0.5 });
  M.rope = new THREE.MeshStandardMaterial({ color: 0xc9a468, roughness: 1.0 });
  M.ropeDark = new THREE.MeshStandardMaterial({ color: 0x8f6d3d, roughness: 1.0 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x2a1a0e, roughness: 1.0 });
  M.hole = new THREE.MeshStandardMaterial({ color: 0x10222e, roughness: 0.9 });
  M.glass = new THREE.MeshPhongMaterial({ color: 0xcdefff, transparent: true, opacity: 0.35, shininess: 120, depthWrite: false, specular: 0xffffff });
  M.water = new THREE.MeshStandardMaterial({ color: 0x2fa8e0, emissive: 0x0b4c78, emissiveIntensity: 0.5, roughness: 0.3 });
  M.ember = new THREE.MeshStandardMaterial({ color: 0xff7b2e, emissive: 0xff5a14, emissiveIntensity: 1.6, roughness: 1 });
  M.net = new THREE.MeshStandardMaterial({ map: T.net, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 1, color: 0xe9d2a4 });
  M.terrain = new THREE.MeshStandardMaterial({ map: T.ground, vertexColors: true, roughness: 1.0 });
  M.grass = new THREE.MeshStandardMaterial({ color: 0x6fb54c, roughness: 1 });
  M.coconut = new THREE.MeshStandardMaterial({ color: 0x7d5230, roughness: 0.9 });
  return M;
}

// ============================================================ 木筏地基（三种破损状态共享几何体）
function tilePlankList(tintVal) {
  const list = [];
  const cols = [1.02, 0.94, 1.08, 0.97, 1.0];
  for (let i = 0; i < 5; i++) {
    const x = -0.78 + i * 0.39;
    const c = cols[i] * (tintVal || 1);
    list.push(box(0.355, 0.09, 1.94, { x, y: -0.045, ry: (i % 2 ? 1 : -1) * 0.008 }, [c, c * 0.98, c * 0.95]));
  }
  return list;
}
export function createTileGeometries(M) {
  const fixed = [];
  // 底部横梁
  fixed.push(box(1.92, 0.13, 0.17, { y: -0.155, z: -0.58 }, [0.78, 0.72, 0.66]));
  fixed.push(box(1.92, 0.13, 0.17, { y: -0.155, z: 0.58 }, [0.82, 0.76, 0.7]));
  // 浮筒（两个蓝色塑料桶）
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.36, 0.36]) {
      fixed.push(cyl(0.3, 0.3, 0.84, 12, { x: sx, y: -0.5, z: sz, rx: Math.PI / 2 }, [0.42, 0.62, 0.86]));
    }
  }
  // 角部绑绳
  for (const sx of [-0.7, 0.7]) {
    for (const sz of [-0.58, 0.58]) {
      fixed.push(cyl(0.035, 0.035, 0.5, 6, { x: sx, y: 0.02, z: sz, rz: Math.PI / 2 }, [1.0, 0.86, 0.62]));
    }
  }
  const hole = box(0.86, 0.03, 1.9, { y: -0.115 }, [1, 1, 1]);
  const geos = {};
  const keeps = { intact: [0, 1, 2, 3, 4], bite1: [0, 1, 2, 4], bite2: [0, 2, 4] };
  for (const key of Object.keys(keeps)) {
    const planks = keeps[key].map((i) => tilePlankList()[i]);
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
  const woodParts = [
    box(0.94, 0.14, 0.74, { y: 0.07 }, [0.92, 0.86, 0.8]),
    box(0.08, 1.02, 0.08, { x: -0.4, y: 0.6, z: -0.3 }, [1.02, 0.96, 0.9]),
    box(0.08, 1.02, 0.08, { x: 0.4, y: 0.6, z: -0.3 }, [0.96, 0.9, 0.84]),
    box(0.08, 1.02, 0.08, { x: -0.4, y: 0.6, z: 0.3 }, [0.96, 0.9, 0.84]),
    box(0.08, 1.02, 0.08, { x: 0.4, y: 0.6, z: 0.3 }, [1.04, 0.98, 0.92]),
    box(0.92, 0.09, 0.09, { y: 1.13, z: -0.3 }, [0.95, 0.9, 0.84]),
    box(0.92, 0.09, 0.09, { y: 1.13, z: 0.3 }, [1.0, 0.94, 0.88]),
    box(0.09, 0.09, 0.72, { x: -0.4, y: 1.13 }, [0.95, 0.9, 0.84]),
    box(0.09, 0.09, 0.72, { x: 0.4, y: 1.13 }, [0.95, 0.9, 0.84]),
  ];
  const woodMesh = new THREE.Mesh(merge(woodParts), M.wood);
  woodMesh.castShadow = true; woodMesh.receiveShadow = true;
  g.add(woodMesh);

  // 玻璃罐
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.62, 16), M.glass);
  glass.position.set(0, 0.48, 0);
  g.add(glass);
  const rim1 = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 6, 16), M.metalPlain);
  rim1.rotation.x = Math.PI / 2; rim1.position.set(0, 0.79, 0); g.add(rim1);
  // 内部水柱
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.56, 14), M.water);
  water.position.set(0, 0.18, 0); water.scale.y = 0.02; water.userData.baseY = 0.18;
  g.add(water);
  // 漏斗
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.13, 0.26, 14, 1, true), M.metalPlain);
  funnel.position.set(0, 1.0, 0); funnel.material.side = THREE.DoubleSide;
  g.add(funnel);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 8), M.metalPlain);
  spout.position.set(0, 0.85, 0); g.add(spout);
  // 炉膛（底部正面）
  const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.3), M.rock);
  firebox.position.set(0, 0.28, 0.34); firebox.castShadow = true; g.add(firebox);
  const ember = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.2), M.ember.clone());
  ember.position.set(0, 0.29, 0.495); ember.visible = false; g.add(ember);
  // 侧面管子
  const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 12, Math.PI), M.metalPlain);
  pipe.position.set(-0.42, 0.5, 0); pipe.rotation.y = Math.PI / 2; g.add(pipe);

  g.userData = { water, ember, firebox };
  return g;
}

export function makeGrill(M) {
  const g = new THREE.Group();
  const parts = [];
  for (const sx of [-0.38, 0.38]) for (const sz of [-0.26, 0.26]) {
    parts.push(cyl(0.035, 0.045, 0.66, 6, { x: sx, y: 0.33, z: sz }, [0.82, 0.74, 0.66]));
  }
  parts.push(box(0.86, 0.05, 0.09, { y: 0.22, z: -0.26 }, [0.8, 0.72, 0.64]));
  parts.push(box(0.86, 0.05, 0.09, { y: 0.22, z: 0.26 }, [0.8, 0.72, 0.64]));
  const woodMesh = new THREE.Mesh(merge(parts), M.wood);
  woodMesh.castShadow = true; woodMesh.receiveShadow = true;
  g.add(woodMesh);

  // 石灶
  const stones = [];
  const sr = mulberry(31);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    stones.push(tint(new THREE.DodecahedronGeometry(0.16, 0), [0.9 + sr() * 0.12, 0.9 + sr() * 0.12, 0.92]).rotateY(sr() * 3).translate(Math.cos(a) * 0.28, 0.13, Math.sin(a) * 0.24));
  }
  const stoneMesh = new THREE.Mesh(merge(stones), M.rockVert);
  stoneMesh.castShadow = true; g.add(stoneMesh);

  // 烤炉与烤网
  const grateParts = [
    box(0.88, 0.11, 0.62, { y: 0.68 }, [0.52, 0.56, 0.6]),
    box(0.9, 0.05, 0.06, { y: 0.755, z: -0.3 }, [0.9, 0.94, 0.96]),
    box(0.9, 0.05, 0.06, { y: 0.755, z: 0.3 }, [0.9, 0.94, 0.96]),
    box(0.06, 0.05, 0.62, { x: -0.44, y: 0.755 }, [0.9, 0.94, 0.96]),
    box(0.06, 0.05, 0.62, { x: 0.44, y: 0.755 }, [0.9, 0.94, 0.96]),
  ];
  for (let i = 0; i < 7; i++) grateParts.push(box(0.035, 0.035, 0.58, { x: -0.36 + i * 0.12, y: 0.755 }, [0.85, 0.88, 0.9]));
  const grate = new THREE.Mesh(merge(grateParts), M.metal);
  grate.castShadow = true; g.add(grate);

  const ember = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.4), M.ember.clone());
  ember.position.set(0, 0.62, 0); ember.visible = false; g.add(ember);

  const slots = [new THREE.Object3D(), new THREE.Object3D(), new THREE.Object3D()];
  const sx = [-0.26, 0, 0.26];
  slots.forEach((s, i) => { s.position.set(sx[i], 0.8, 0); g.add(s); });
  g.userData = { ember, slots, foodMeshes: [null, null, null] };
  return g;
}

export function makeFoodMesh(itemId, M) {
  let geo, mesh;
  if (itemId === 'raw_fish') {
    geo = new THREE.SphereGeometry(0.1, 8, 6); geo.scale(1.9, 0.55, 0.8);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x86c3e0, roughness: 0.6 }));
  } else if (itemId === 'raw_shark') {
    geo = new THREE.BoxGeometry(0.26, 0.07, 0.17);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd27a82, roughness: 0.7 }));
  } else if (itemId === 'potato') {
    geo = new THREE.SphereGeometry(0.09, 8, 6); geo.scale(1.25, 0.85, 1);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd9b46b, roughness: 0.85 }));
  } else {
    geo = new THREE.ConeGeometry(0.085, 0.2, 7);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc0485f, roughness: 0.75 }));
  }
  mesh.castShadow = true;
  return mesh;
}
export function setFoodMeshState(mesh, state) {
  if (!mesh) return;
  const c = state === 0 ? null : state === 1 ? 0x9c5a2a : 0x2b211a;
  if (c !== null) mesh.material.color.setHex(c);
}

export function makeNet(M) {
  const g = new THREE.Group();
  const woodParts = [
    box(0.07, 1.18, 0.07, { x: -0.6, y: 0.59, z: -0.3 }, [0.95, 0.9, 0.84]),
    box(0.07, 1.18, 0.07, { x: 0.6, y: 0.59, z: -0.3 }, [1.0, 0.94, 0.88]),
    box(1.32, 0.07, 0.07, { y: 1.18, z: -0.3 }, [0.98, 0.92, 0.86]),
    box(1.32, 0.06, 0.06, { y: 0.1, z: -0.3 }, [0.9, 0.84, 0.78]),
  ];
  const woodMesh = new THREE.Mesh(merge(woodParts), M.wood);
  woodMesh.castShadow = true; g.add(woodMesh);

  // 网兜：两片倾斜的网面
  const netGeo = new THREE.PlaneGeometry(1.18, 0.95, 4, 4);
  const pos = netGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const k = (y + 0.475) / 0.95; // 0 底 1 顶
    pos.setZ(i, -0.18 - Math.sin(k * Math.PI) * 0.32);
    pos.setX(i, x * (0.82 + 0.18 * k));
  }
  netGeo.computeVertexNormals();
  const net1 = new THREE.Mesh(netGeo, M.net);
  net1.position.set(0, 0.62, -0.03);
  g.add(net1);
  const net2 = net1.clone();
  net2.rotation.y = Math.PI;
  net2.position.z = -0.57;
  g.add(net2);
  // 网中捕获物示意
  const bundle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc99a5c, roughness: 0.9 }));
  bundle.scale.set(1.2, 0.7, 0.9); bundle.position.set(0, 0.42, -0.3);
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
export function makeDebris(type, M, T) {
  const g = new THREE.Group();
  const rnd = mulberry(type.length * 977 + Math.floor(Math.random() * 1e6));
  if (type === 'plank') {
    const parts = [
      box(1.35, 0.07, 0.3, { ry: 0.1 }, [1.0, 0.96, 0.92]),
      box(1.0, 0.06, 0.24, { x: 0.15, y: 0.09, z: 0.2, ry: -0.16 }, [0.9, 0.84, 0.78]),
    ];
    const m = new THREE.Mesh(merge(parts), M.wood);
    m.position.y = 0.02; m.castShadow = true;
    g.add(m);
  } else if (type === 'plastic') {
    const parts = [];
    // 水瓶
    parts.push(cyl(0.08, 0.095, 0.34, 10, { x: -0.18, y: 0.06, z: 0, rz: Math.PI / 2 }, [1, 1, 1]));
    parts.push(cyl(0.05, 0.05, 0.09, 8, { x: -0.38, y: 0.06, z: 0, rz: Math.PI / 2 }, [0.42, 0.66, 0.95]));
    // 塑料罐
    parts.push(cyl(0.14, 0.14, 0.2, 10, { x: 0.22, y: 0.02, z: 0.08, rx: 0.25 }, [0.55, 0.78, 0.96]));
    parts.push(cyl(0.15, 0.15, 0.03, 10, { x: 0.22, y: 0.13, z: 0.08, rx: 0.25 }, [1, 1, 1]));
    const m = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 }));
    m.castShadow = true;
    g.add(m);
  } else if (type === 'palm_leaf') {
    const geo = new THREE.PlaneGeometry(1.55, 0.62, 8, 1);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 1.6) * 0.09 + 0.04);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: T.leaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: 0xd8eeb0 }));
    m.position.y = 0.03; m.castShadow = true;
    g.add(m);
  } else if (type === 'scrap') {
    const parts = [
      box(0.62, 0.05, 0.42, { ry: 0.3, rx: 0.08 }, [1, 1, 1]),
      cyl(0.06, 0.06, 0.7, 8, { x: 0.1, y: 0.08, z: 0.1, rz: Math.PI / 2, ry: 0.5 }, [0.9, 0.9, 0.9]),
      box(0.16, 0.16, 0.16, { x: -0.2, y: 0.07, z: -0.12, ry: 0.5 }, [0.8, 0.82, 0.84]),
    ];
    const m = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ map: T.metal, vertexColors: true, roughness: 0.5, metalness: 0.65 }));
    m.castShadow = true; g.add(m);
  } else if (type === 'barrel') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.85, 18), M.barrel);
    m.rotation.set(0.22, 0, 0.12); m.position.y = 0.08; m.castShadow = true;
    g.add(m);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18), M.plasticBlue);
    top.rotation.set(0.22, 0, 0.12); top.position.set(0.1, 0.5, -0.09);
    g.add(top);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.035, 6, 18), M.rope);
    rope.rotation.set(Math.PI / 2 + 0.22, 0, 0.12); rope.position.set(0.03, 0.05, 0.0);
    g.add(rope);
  } else if (type === 'crate') {
    const parts = [box(0.72, 0.5, 0.72, { y: 0.12 }, [1.0, 0.94, 0.86])];
    for (const sx of [-0.33, 0.33]) for (const sz of [-0.33, 0.33]) parts.push(box(0.09, 0.56, 0.09, { x: sx, y: 0.12, z: sz }, [0.78, 0.72, 0.64]));
    for (const sy of [0.39, -0.15]) {
      parts.push(box(0.82, 0.08, 0.08, { y: sy, z: 0.34 }, [0.82, 0.76, 0.68]));
      parts.push(box(0.82, 0.08, 0.08, { y: sy, z: -0.34 }, [0.82, 0.76, 0.68]));
      parts.push(box(0.08, 0.08, 0.82, { x: 0.34, y: sy }, [0.82, 0.76, 0.68]));
      parts.push(box(0.08, 0.08, 0.82, { x: -0.34, y: sy }, [0.82, 0.76, 0.68]));
    }
    const m = new THREE.Mesh(merge(parts), M.wood);
    m.castShadow = true; g.add(m);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.84), M.metalPlain);
    strap.position.y = 0.12; g.add(strap);
  }
  g.userData.type = type;
  g.userData.radius = { plank: 0.95, plastic: 0.8, palm_leaf: 0.9, scrap: 0.8, barrel: 0.85, crate: 0.85 }[type] || 0.85;
  return g;
}

// ============================================================ 鲨鱼
export function makeShark(M) {
  const grey = new THREE.MeshStandardMaterial({ color: 0x5c7a8c, roughness: 0.55 });
  const greyDark = new THREE.MeshStandardMaterial({ color: 0x476173, roughness: 0.6 });
  const belly = new THREE.MeshStandardMaterial({ color: 0xe2e9e4, roughness: 0.7 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0xb7505c, roughness: 0.8 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });

  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  root.add(bodyG);

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), grey);
  body.scale.set(0.52, 0.56, 1.58);
  body.castShadow = true;
  bodyG.add(body);

  const bel = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), belly);
  bel.scale.set(0.44, 0.36, 1.3);
  bel.position.set(0, -0.2, 0.16);
  bodyG.add(bel);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), grey);
  snout.scale.set(0.36, 0.33, 0.68);
  snout.position.set(0, 0.02, 1.42);
  bodyG.add(snout);

  // 背鳍
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(0.5, 0); finShape.quadraticCurveTo(0.42, 0.35, 0.12, 0.78); finShape.quadraticCurveTo(0.02, 0.3, 0, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.08, bevelEnabled: false });
  finGeo.translate(-0.2, 0, -0.04);
  finGeo.rotateY(-Math.PI / 2);
  const dorsal = new THREE.Mesh(finGeo, greyDark);
  dorsal.position.set(0, 0.5, -0.08); dorsal.rotation.x = 0.22; dorsal.castShadow = true;
  bodyG.add(dorsal);

  // 胸鳍
  const pecGeo = new THREE.ConeGeometry(0.16, 0.78, 4);
  pecGeo.scale(1, 1, 0.32);
  const pL = new THREE.Mesh(pecGeo, greyDark);
  pL.position.set(-0.46, -0.22, 0.42); pL.rotation.set(0.3, 0, -1.15);
  const pR = new THREE.Mesh(pecGeo, greyDark);
  pR.position.set(0.46, -0.22, 0.42); pR.rotation.set(0.3, 0, 1.15);
  bodyG.add(pL, pR);

  // 尾
  const tail = new THREE.Group();
  tail.position.set(0, 0, -1.38);
  bodyG.add(tail);
  const ts = new THREE.Shape();
  ts.moveTo(0, 0); ts.lineTo(0.62, 0.62); ts.quadraticCurveTo(0.3, 0.2, 0.2, 0.02); ts.quadraticCurveTo(0.34, -0.34, 0.58, -0.56); ts.lineTo(0, -0.05); ts.lineTo(-0.05, 0.05);
  const tGeo = new THREE.ExtrudeGeometry(ts, { depth: 0.07, bevelEnabled: false });
  tGeo.translate(0, 0, -0.035);
  tGeo.rotateY(Math.PI / 2);
  tGeo.scale(1, 1, 1);
  const tailFin = new THREE.Mesh(tGeo, greyDark);
  tailFin.rotation.set(0, 0, 0);
  tailFin.position.set(0, 0, 0.1);
  tailFin.castShadow = true;
  tail.add(tailFin);

  // 嘴 / 下颌
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.2, 1.22);
  bodyG.add(jaw);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), belly);
  lower.scale.set(0.3, 0.1, 0.42);
  lower.position.set(0, -0.04, 0.2);
  jaw.add(lower);
  const mouthIn = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mouthMat);
  mouthIn.scale.set(0.25, 0.07, 0.3);
  mouthIn.position.set(0, 0.06, 0.14);
  jaw.add(mouthIn);
  // 牙齿
  const toothGeo = new THREE.ConeGeometry(0.035, 0.12, 5);
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const z = 0.28 - t * t * 0.24;
    const x = t * 0.24;
    const tooth = new THREE.Mesh(toothGeo, whiteMat);
    tooth.position.set(x, 0.16, z);
    jaw.add(tooth);
    const toothUp = tooth.clone();
    toothUp.position.set(x, 0.53, z + 0.02);
    toothUp.rotation.x = Math.PI;
    bodyG.add(toothUp);
  }

  // 眼睛
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.2 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeMat);
    eye.position.set(sx * 0.34, 0.16, 0.98);
    bodyG.add(eye);
    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), greyDark);
    brow.scale.set(1, 0.5, 1.3); brow.position.set(sx * 0.33, 0.23, 0.94);
    bodyG.add(brow);
  }

  root.userData = { bodyG, tail, jaw };
  return root;
}

// ============================================================ 小岛植被
function palmBladeGeometry() {
  const L = 2.55, W = 0.88, segs = 7;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = W * (0.5 + 0.5 * Math.sin(Math.PI * Math.pow(t, 0.75)));
    const z = t * L;
    const y = 0.5 * Math.sin(t * 1.7) - 1.05 * t * t;
    pos.push(-w / 2, y, z, w / 2, y, z);
    uv.push(0, t, 1, t);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function makePalmTree(M, rnd) {
  const g = new THREE.Group();
  const height = 3.4 + rnd() * 1.25;
  const bendX = (rnd() - 0.5) * 1.15, bendZ = (rnd() - 0.5) * 0.8;
  const segs = 14;
  const trunkParts = [];
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const tm = (t0 + t1) / 2;
    const bx = bendX * tm * tm, bz = bendZ * tm * tm;
    const rB = 0.175 - 0.085 * t0, rT = 0.175 - 0.085 * t1;
    const segH = height / segs;
    const ge = new THREE.CylinderGeometry(rT * 0.965, rB * 1.035, segH * 1.22, 8);
    ge.rotateZ(-Math.atan2(bendX * 2 * tm, height) * 0.6);
    ge.rotateX(Math.atan2(bendZ * 2 * tm, height) * 0.6);
    ge.translate(bx, segH * (i + 0.5), bz);
    trunkParts.push(ge);
  }
  const trunk = new THREE.Mesh(mergeGeometries(trunkParts, false), M.bark);
  trunk.castShadow = true; trunk.receiveShadow = true;
  g.add(trunk);

  const topX = bendX, topZ = bendZ, topY = height;
  const leafGeos = [];
  const N = 11;
  for (let i = 0; i < N; i++) {
    const yaw = (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
    const tilt = -0.28 + rnd() * 0.55; // 上扬或下垂
    const scale = 0.82 + rnd() * 0.36;
    const blade = palmBladeGeometry();
    blade.scale(scale, scale * (0.8 + rnd() * 0.3), scale);
    blade.rotateX(tilt);
    blade.rotateY(yaw);
    blade.translate(topX, topY - 0.05, topZ);
    leafGeos.push(blade);
  }
  const leaves = new THREE.Mesh(mergeGeometries(leafGeos, false), M.leaf);
  leaves.castShadow = true;
  g.add(leaves);

  const nutParts = [];
  const nuts = 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < nuts; i++) {
    const a = rnd() * 6.28;
    nutParts.push(sph(0.16, { x: topX + Math.cos(a) * 0.2, y: topY - 0.22 - rnd() * 0.1, z: topZ + Math.sin(a) * 0.2 }, [1, 1, 1], 8, 6));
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
  const geo = new THREE.DodecahedronGeometry(r, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + rnd() * 0.32;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.78, p.getZ(i) * k * 0.9);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, M.rock);
  m.position.y = r * 0.42; m.rotation.y = rnd() * 6.28;
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  g.userData = { radius: r };
  return g;
}

export function makePlant(M, rnd, fruitType) {
  const g = new THREE.Group();
  // 叶丛
  const leafParts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rnd();
    leafParts.push(sph(0.19, { x: Math.cos(a) * 0.2, y: 0.16, z: Math.sin(a) * 0.2, sx: 1.25, sy: 0.55, sz: 0.8 }, [0.85 + rnd() * 0.3, 0.9 + rnd() * 0.2, 0.8], 7, 5));
  }
  const foliage = new THREE.Mesh(mergeGeometries(leafParts, false), M.grass);
  foliage.castShadow = true;
  g.add(foliage);
  // 果实
  let fcol = 0xe09a55, fy = 0.24, fr = 0.1;
  if (fruitType === 'potato') { fcol = 0xd3ac67; fy = 0.12; fr = 0.085; }
  else if (fruitType === 'beet') { fcol = 0xc0485f; fy = 0.14; fr = 0.09; }
  else if (fruitType === 'mango') { fcol = 0xf2a23a; fy = 0.3; fr = 0.095; }
  const fruitMat = new THREE.MeshStandardMaterial({ color: fcol, roughness: 0.7 });
  const fruit = new THREE.Group();
  const fs = fruitType === 'mango' ? 2 : 2;
  for (let i = 0; i < fs; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(fr, 8, 6), fruitMat);
    m.position.set((i ? 1 : -1) * 0.14, fy + (i ? 0.03 : 0), (i ? 0.08 : -0.06));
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

  // 地形
  const seg = 58;
  const size = R * 2.5;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const sandA = new THREE.Color('#f5e7bb'), sandB = new THREE.Color('#e3cd97');
  const grassA = new THREE.Color('#8fc45d'), grassB = new THREE.Color('#5d9c48');
  const wet = new THREE.Color('#c3ae7f');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const d = Math.hypot(x, z) / R;
    const n = Math.sin(x * 0.55 + seed) * Math.cos(z * 0.47 - seed * 0.3) * 0.5 + 0.5;
    if (h < 0.12) c.copy(wet).lerp(sandB, Math.max(0, h + 0.6));
    else if (h < 0.62 + n * 0.12) c.copy(sandB).lerp(sandA, n);
    else c.copy(grassA).lerp(grassB, Math.min(1, Math.max(0, (h - 0.62) / 1.4 * 0.8 + n * 0.25)));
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

  // 棕榈树
  const trees = [];
  for (let tries = 0; tries < 60 && trees.length < 5; tries++) {
    const a = rnd() * Math.PI * 2, d = (0.14 + rnd() * 0.5) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.95 || !free(x, z, 2.3)) continue;
    const tree = makePalmTree(M, rnd);
    tree.position.set(x, h - 0.08, z);
    tree.rotation.y = rnd() * 6.28;
    group.add(tree);
    trees.push({ group: tree, x, z, h });
    colliders.push({ x, z, r: 0.34 });
    occupied.push({ x, z });
  }
  // 岩石
  const rocks = [];
  for (let tries = 0; tries < 50 && rocks.length < 3; tries++) {
    const a = rnd() * Math.PI * 2, d = (0.22 + rnd() * 0.52) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.5 || !free(x, z, 1.8)) continue;
    const rock = makeRock(M, rnd);
    rock.position.set(x, h - 0.06, z);
    group.add(rock);
    rocks.push({ group: rock, x, z, h });
    colliders.push({ x, z, r: rock.userData.radius * 0.8 });
    occupied.push({ x, z });
  }
  // 果丛
  const plants = [];
  const fruitTypes = ['potato', 'beet', 'mango'];
  for (let tries = 0; tries < 60 && plants.length < 4; tries++) {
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
  // 沙滩物资箱
  let crate = null;
  for (let tries = 0; tries < 30; tries++) {
    const a = rnd() * Math.PI * 2, d = (0.72 + rnd() * 0.18) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.12 || h > 0.5 || !free(x, z, 1.2)) continue;
    const cm = makeDebris('crate', M, T);
    cm.position.set(x, h - 0.05, z);
    cm.rotation.y = rnd() * 6.28;
    cm.scale.setScalar(1.05);
    group.add(cm);
    crate = { group: cm, x, z, h };
    break;
  }
  // 装饰：小花与草丛
  const deco = [];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = (0.2 + rnd() * 0.7) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = heightAt(x, z);
    if (h < 0.55) continue;
    deco.push(sph(0.045, { x, y: h + 0.26, z }, [0.95, 0.72, 0.3], 5, 4));
    deco.push(cyl(0.012, 0.012, 0.24, 4, { x, y: h + 0.12, z }, [0.4, 0.72, 0.34]));
    if (rnd() > 0.5) deco.push(sph(0.045, { x: x + 0.1, y: h + 0.22, z: z + 0.06 }, [0.98, 0.92, 0.95], 5, 4));
  }
  if (deco.length) {
    const dm = new THREE.Mesh(mergeGeometries(deco, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    group.add(dm);
  }

  return { group, terrain, trees, rocks, plants, crate, colliders, occupied };
}

// ============================================================ 第一人称手持工具
export function makeHandTools(M, T) {
  const tools = {};
  const metal = new THREE.MeshStandardMaterial({ color: 0xaebac4, roughness: 0.3, metalness: 0.85 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.88 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x7d5229, roughness: 0.62 });
  const UP = new THREE.Vector3(0, 1, 0);
  // 沿方向 d 从 a 点起放置一段圆柱
  const beam = (rTop, rBot, len, a, d, mat) => {
    const dir = d.clone().normalize();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 7), mat);
    mesh.quaternion.setFromUnitVectors(UP, dir);
    mesh.position.copy(a).addScaledVector(dir, len / 2);
    return mesh;
  };

  // 钩爪：右手握绳，铁钩在前上方
  {
    const g = new THREE.Group();
    const hand = new THREE.Vector3(0.02, -0.03, 0.0);
    const ropeDir = new THREE.Vector3(-0.08, 0.5, -1);
    const dn = ropeDir.clone().normalize();
    g.add(beam(0.011, 0.013, 0.3, hand, ropeDir, M.rope));
    const end = hand.clone().addScaledVector(dn, 0.3);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.013, 6, 12), M.rope);
    knot.quaternion.setFromUnitVectors(UP, dn); knot.position.copy(end); g.add(knot);
    const hookG = new THREE.Group();
    hookG.position.copy(end).add(new THREE.Vector3(0, -0.045, -0.02));
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 22, Math.PI * 1.5), metal);
    hook.rotation.set(0.15, 0.55, 0.5); hookG.add(hook);
    const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.085, 6), metal);
    tipCone.position.set(0.068, 0.05, 0.01); tipCone.rotation.z = -2.25; hookG.add(tipCone);
    const barb = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 5), metal);
    barb.position.set(-0.05, 0.066, 0.0); barb.rotation.z = 0.55; hookG.add(barb);
    g.add(hookG);
    g.userData = { tipOffset: new THREE.Vector3(0, 0.16, 0) };
    tools.hook = g;
  }
  // 鱼竿
  {
    const g = new THREE.Group();
    const o = new THREE.Vector3(0.02, -0.12, 0.2);
    const d = new THREE.Vector3(0.05, 0.33, -1);
    const dn = d.clone().normalize();
    g.add(beam(0.007, 0.016, 1.62, o, d, rodMat));
    g.add(beam(0.026, 0.029, 0.28, o, d, darkWood));
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 10), M.metalPlain);
    reel.position.copy(o).addScaledVector(dn, 0.21).add(new THREE.Vector3(-0.035, -0.035, 0.0));
    reel.rotation.set(Math.PI / 2, 0, 0.35); g.add(reel);
    const crane = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 5), M.metalPlain);
    crane.position.copy(o).addScaledVector(dn, 0.21).add(new THREE.Vector3(-0.02, -0.02, 0)); g.add(crane);
    const tip = new THREE.Object3D();
    tip.position.copy(o).addScaledVector(dn, 1.63);
    g.add(tip);
    g.userData = { tip };
    tools.rod = g;
  }
  // 木矛
  {
    const g = new THREE.Group();
    const o = new THREE.Vector3(0.02, -0.06, 0.16);
    const d = new THREE.Vector3(0.03, 0.15, -1);
    const dn = d.clone().normalize();
    g.add(beam(0.013, 0.02, 1.46, o, d, M.bark));
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.011, 6, 10), M.rope);
    wrap.position.copy(o).addScaledVector(dn, 1.2); wrap.quaternion.setFromUnitVectors(UP, dn); g.add(wrap);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.24, 6), new THREE.MeshStandardMaterial({ color: 0xcdd8de, roughness: 0.28, metalness: 0.85 }));
    tip.position.copy(o).addScaledVector(dn, 1.57); tip.quaternion.setFromUnitVectors(UP, dn); g.add(tip);
    tools.spear = g;
  }
  // 建造锤
  {
    const g = new THREE.Group();
    const o = new THREE.Vector3(0.03, -0.1, 0.14);
    const d = new THREE.Vector3(0.02, 0.42, -1);
    const dn = d.clone().normalize();
    g.add(beam(0.02, 0.025, 0.5, o, d, M.woodPlain));
    const headG = new THREE.Group();
    headG.position.copy(o).addScaledVector(dn, 0.47);
    headG.quaternion.setFromUnitVectors(UP, dn);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.09, 0.09), M.metalPlain);
    head.castShadow = true; headG.add(head);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 7), M.rope);
    band.position.y = -0.06; headG.add(band);
    g.add(headG);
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

export { mulberry };