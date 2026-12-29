// 游戏核心逻辑：木筏建造、钩爪打捞、净水器/烤架/收集网、钓鱼、鲨鱼、小岛、昼夜、存档
import * as THREE from 'three';
import {
  TILE, DECK_Y, EYE, DAY_LENGTH, DRIFT_SPEED, waveHeight, ITEMS, COOK_MAP, TOOLS, RECIPES, BUILDS,
  DEBRIS_TABLE, SHARK, PURIFIER, GRILL,
} from './config.js';
import {
  createTileMesh, makeStructure, makeDebris, makeShark, buildIslandVisual, makeBuildGhost, makeFoodMesh, setFoodMeshState, mulberry,
} from './models.js';

const SAVE_KEY = 'raft_fan_save_v1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerpAngle = (a, b, t) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

// 岛上地形高度函数（同一函数用于建网格与行走采样）
function makeIslandHeight(R, seed) {
  const h1 = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 0.013) * 43758.5453;
    return s - Math.floor(s);
  };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h1(xi, yi), b = h1(xi + 1, yi), c = h1(xi, yi + 1), d = h1(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, z) => {
    const d = Math.hypot(x, z);
    const q = d / R;
    if (q > 1.12) return -1.5;
    const n = vnoise(x * 0.24 + 7.3, z * 0.24 - 3.1) * 0.62 + vnoise(x * 0.55 - 2.2, z * 0.55 + 4.7) * 0.38;
    const shore = 1 - 0.1 * (n - 0.5) * 2;
    const qq = q / shore;
    if (qq >= 1.07) return -0.55;
    const base = smoothstep(1.07, 0.4, qq);
    const bumps = vnoise(x * 1.15 + 11, z * 1.15 + 5) * 0.22;
    return -0.55 + base * (2.25 + n * 1.25) + bumps * base;
  };
}

export class Game {
  constructor(deps) {
    Object.assign(this, deps); // scene, camera, renderer, world, M, T, fx, audio, geos, handTools, hooks
    this.state = 'menu';
    this.inventory = {};
    this.tools = { rod: false, spear: false };
    this.tool = 'hook';
    this.vitals = { health: 100, hunger: 85, thirst: 85 };
    this.player = { x: 0.4, z: 0.4, feetY: DECK_Y, yaw: 0, pitch: 0, bob: 0, bobAmp: 0 };
    this.moveInput = { x: 0, y: 0 };
    this.tiles = new Map();
    this.debrisList = [];
    this.falling = [];
    this.day = 1;
    this.tod = 8.5 / 24 * DAY_LENGTH;
    this.elapsed = 0;
    this.docked = false;
    this.island = null;
    this.islandTimer = 22;
    this.islandSpawnedOnce = false;
    this.shark = null;
    this.hook = { state: 'idle', pos: new THREE.Vector3(), vel: new THREE.Vector3(), target: null, t: 0, cooldown: 0 };
    this.fishing = { state: 'idle', t: 0, wait: 0, biteT: 0, target: new THREE.Vector3() };
    this.buildMode = null;
    this.buildCandidate = null;
    this.ghost = null;
    this.target = null;
    this.prompt = null;
    this.dockPrompt = null;
    this.aimHint = '';
    this.shake = 0;
    this.swing = 0;
    this.spear = { cooldown: 0, anim: 0 };
    this.stats = { pickups: 0, crafted: 0, built: 0, fishCaught: 0, sharksRepelled: 0, treesChopped: 0 };
    this.saveTimer = 0;
    this.spawnTimer = 1.2;
    this.time = 0;
    this.debrisBudget = 20;
    this._tmpV = new THREE.Vector3();
    this._initFxObjects();
    this.createRaftBase();
    this.populateInitialDebris();
    this.setTool('hook');
    this.world.setTime(this.hours());
  }

  hours() { return (this.tod / DAY_LENGTH) * 24; }

  // ------------------------------------------------------------ 基础对象
  _initFxObjects() {
    // 钩爪飞行模型
    const hookMesh = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0xc8d3da, roughness: 0.3, metalness: 0.3 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 6, 16, Math.PI * 1.4), metal);
    arc.rotation.z = -2.2;
    hookMesh.add(arc);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 6), metal);
    tip.position.set(0.16, 0.02, 0); tip.rotation.z = -1.1;
    hookMesh.add(tip);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.2, 6), metal);
    shaft.position.y = 0.19; hookMesh.add(shaft);
    hookMesh.visible = false;
    this.scene.add(hookMesh);
    this.hookMesh = hookMesh;

    const ropeGeo = new THREE.BufferGeometry().setFromPoints(new Array(12).fill(0).map(() => new THREE.Vector3()));
    const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0xd8b680 }));
    rope.visible = false; rope.frustumCulled = false;
    this.scene.add(rope);
    this.ropeLine = rope;

    // 鱼漂
    const bobber = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe84a4a, roughness: 0.5 }));
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 5), new THREE.MeshStandardMaterial({ color: 0xf2e6c8 }));
    stick.position.y = 0.14;
    bobber.add(b1, b2, stick);
    bobber.visible = false;
    this.scene.add(bobber);
    this.bobber = bobber;
  }

  clearWorldObjects() {
    for (const t of this.tiles.values()) this.scene.remove(t.group);
    this.tiles.clear();
    for (const d of this.debrisList) this.scene.remove(d.group);
    this.debrisList.length = 0;
    for (const f of this.falling) this.scene.remove(f.group);
    this.falling.length = 0;
    this.removeIsland();
    if (this.shark) { this.scene.remove(this.shark.group); this.shark = null; }
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; }
    this.buildMode = null; this.buildCandidate = null;
    this.hookMesh.visible = false; this.ropeLine.visible = false; this.bobber.visible = false;
    this.hook.state = 'idle'; this.hook.target = null;
    this.fishing.state = 'idle';
  }

  // ------------------------------------------------------------ 木筏地基
  createRaftBase() {
    for (const [gx, gz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.addTile(gx, gz, 0, Math.floor(Math.random() * 4));
  }

  tileKey(gx, gz) { return gx + ',' + gz; }
  tileWorld(gx, gz) { return { x: gx * TILE - 1, z: gz * TILE - 1 }; }

  addTile(gx, gz, bites = 0, rot = 0) {
    if (this.tiles.has(this.tileKey(gx, gz))) return null;
    const group = new THREE.Group();
    const { x, z } = this.tileWorld(gx, gz);
    group.position.set(x, DECK_Y, z);
    const mesh = createTileMesh(this.geos, bites, this.M.woodDeck);
    mesh.rotation.y = rot * Math.PI / 2;
    group.add(mesh);
    this.scene.add(group);
    const tile = { gx, gz, x, z, group, mesh, bites, rot, structure: null };
    this.tiles.set(this.tileKey(gx, gz), tile);
    return tile;
  }

  setTileBites(tile, bites) {
    tile.bites = bites;
    const newMesh = createTileMesh(this.geos, bites, this.M.woodDeck);
    newMesh.rotation.y = tile.mesh.rotation.y;
    tile.group.remove(tile.mesh);
    tile.group.add(newMesh);
    tile.mesh = newMesh;
  }

  removeTile(tile) {
    if (tile.structure) this.destroyStructure(tile);
    this.scene.remove(tile.group);
    this.tiles.delete(this.tileKey(tile.gx, tile.gz));
  }

  edgeTiles() {
    return [...this.tiles.values()].filter((t) => {
      let n = 0;
      if (this.tiles.has(this.tileKey(t.gx + 1, t.gz))) n++;
      if (this.tiles.has(this.tileKey(t.gx - 1, t.gz))) n++;
      if (this.tiles.has(this.tileKey(t.gx, t.gz + 1))) n++;
      if (this.tiles.has(this.tileKey(t.gx, t.gz - 1))) n++;
      return n < 4;
    });
  }

  // ------------------------------------------------------------ 新游戏 / 读档
  newGame() {
    this.clearWorldObjects();
    this.inventory = { plank: 3, palm_leaf: 3, plastic: 1 };
    this.tools = { rod: false, spear: false };
    this.vitals = { health: 100, hunger: 86, thirst: 86 };
    this.player = { x: 0.4, z: 0.4, feetY: DECK_Y, yaw: 0, pitch: -0.08, bob: 0, bobAmp: 0 };
    this.day = 1; this.tod = 8.5 / 24 * DAY_LENGTH; this.elapsed = 0;
    this.stats = { pickups: 0, crafted: 0, built: 0, fishCaught: 0, sharksRepelled: 0, treesChopped: 0 };
    this.docked = false; this.islandTimer = 22; this.islandSpawnedOnce = false;
    this.hook = { state: 'idle', pos: new THREE.Vector3(), vel: new THREE.Vector3(), target: null, t: 0, cooldown: 0 };
    this.fishing = { state: 'idle', t: 0, wait: 0, biteT: 0, target: new THREE.Vector3() };
    this.shake = 0; this.spear = { cooldown: 0, anim: 0 };
    this.spawnTimer = 1.5;
    this.createRaftBase();
    this.populateInitialDebris();
    this.shark = this.createShark();
    this.setTool('hook');
    this.world.setTime(this.hours());
    this.saveTimer = 0;
    this.state = 'playing';
    this.save();
  }

  populateInitialDebris() {
    const spots = [
      ['plank', -2.6, -6.0], ['plastic', 2.8, -7.4], ['palm_leaf', 0.6, -9.6], ['barrel', 5.2, -14],
      ['crate', -5.6, -15.5], ['scrap', 3.0, -11.5], ['plank', -1.6, -13.2], ['palm_leaf', 4.2, -18.5],
      ['plastic', -4.4, -9.5], ['plank', 6.5, -21], ['barrel', -8.5, -25], ['crate', 8, -30],
    ];
    for (const [type, x, z] of spots) this.spawnDebris(type, x, z);
  }

  // ------------------------------------------------------------ 状态：工具
  setTool(id) {
    if (id === 'rod' && !this.tools.rod) { this.hooks.openCraft(); return; }
    if (id === 'spear' && !this.tools.spear) { this.hooks.openCraft(); return; }
    if (this.tool !== id) {
      this.cancelFishing();
      if (this.tool === 'hammer') this.setBuildMode(null);
      if (this.hook.state !== 'idle') this.retractHook();
    }
    this.tool = id;
    for (const k of Object.keys(this.handTools)) this.handTools[k].visible = (k === id);
    if (id !== 'hook') this.hookMesh.visible = false;
    this.hooks.hudDirty();
  }

  // ------------------------------------------------------------ 鲨鱼
  createShark() {
    const group = makeShark(this.M);
    this.scene.add(group);
    return {
      group, state: 'circle', angle: Math.random() * 6.28, radius: 10.5, dir: Math.random() > 0.5 ? 1 : -1,
      pos: new THREE.Vector3(0, -1.1, -10), yaw: 0, hp: 3, timer: SHARK.firstAttack + Math.random() * 10,
      attackPoint: new THREE.Vector3(), tile: null, biteT: 0, biteTick: 0, fleeT: 0, stun: 0, roll: 0, pitch: 0,
    };
  }

  // ------------------------------------------------------------ 漂浮物
  pickDebrisType() {
    const total = Object.values(DEBRIS_TABLE).reduce((s, v) => s + v.weight, 0);
    let r = Math.random() * total;
    for (const k of Object.keys(DEBRIS_TABLE)) { r -= DEBRIS_TABLE[k].weight; if (r <= 0) return k; }
    return 'plank';
  }

  spawnDebris(type, x, z) {
    const group = makeDebris(type, this.M, this.T);
    this.scene.add(group);
    const d = { group, type, x, z, radius: group.userData.radius, phase: Math.random() * 6.28, rot: Math.random() * 6.28, collected: false, y: 0 };
    group.position.set(x, 0, z);
    this.debrisList.push(d);
    return d;
  }

  debrisLoot(type) {
    const loot = {};
    const add = (k, n) => { loot[k] = (loot[k] || 0) + n; };
    if (type === 'plank') add('plank', Math.random() < 0.3 ? 2 : 1);
    else if (type === 'plastic') add('plastic', Math.random() < 0.35 ? 2 : 1);
    else if (type === 'palm_leaf') add('palm_leaf', Math.random() < 0.4 ? 2 : 1);
    else if (type === 'scrap') add('scrap', 1);
    else if (type === 'barrel') {
      add('plank', 1 + Math.floor(Math.random() * 2));
      add('plastic', 1 + Math.floor(Math.random() * 2));
      add('palm_leaf', 1 + Math.floor(Math.random() * 2));
      if (Math.random() < 0.5) add('scrap', 1);
    } else if (type === 'crate') {
      add('scrap', 1); add('plastic', 1); add('plank', 1);
      const foods = ['potato', 'beet', 'mango', 'coconut', 'raw_fish'];
      add(foods[Math.floor(Math.random() * foods.length)], 1);
    }
    return loot;
  }

  claimDebris(d) {
    if (d.collected) return;
    d.collected = true;
    const loot = this.debrisLoot(d.type);
    for (const k of Object.keys(loot)) this.give(k, loot[k]);
    this.stats.pickups++;
    this.audio.play('pickup');
    this.fx.splash({ x: d.x, y: 0.05, z: d.z }, 0.6);
    this.scene.remove(d.group);
    const i = this.debrisList.indexOf(d);
    if (i >= 0) this.debrisList.splice(i, 1);
    this.hooks.hudDirty();
  }

  // ------------------------------------------------------------ 物品
  give(item, n = 1, silent = false) {
    this.inventory[item] = (this.inventory[item] || 0) + n;
    if (!silent) this.hooks.toast(item, n);
    this.hooks.hudDirty();
  }

  count(item) { return this.inventory[item] || 0; }

  canAfford(cost) { return Object.keys(cost).every((k) => this.count(k) >= cost[k]); }

  payCost(cost) { for (const k of Object.keys(cost)) this.inventory[k] = Math.max(0, this.count(k) - cost[k]); }

  consumeItem(item) {
    const def = ITEMS[item];
    if (!def || def.kind !== 'food' || this.count(item) <= 0) return false;
    this.inventory[item]--;
    const f = def.food || {};
    if (f.hunger) this.vitals.hunger = clamp(this.vitals.hunger + f.hunger, 0, 100);
    if (f.thirst) this.vitals.thirst = clamp(this.vitals.thirst + f.thirst, 0, 100);
    if (f.health) this.vitals.health = clamp(this.vitals.health + f.health, 0, 100);
    this.audio.play(def.icon === 'fresh_water' ? 'drink' : 'eat');
    this.hooks.toastUse(item, f);
    this.hooks.hudDirty();
    return true;
  }

  craft(id) {
    const r = RECIPES.find((x) => x.id === id);
    if (!r) return false;
    if (r.unique && this.tools[r.unique]) { this.audio.play('error'); return false; }
    if (!this.canAfford(r.cost)) { this.audio.play('error'); return false; }
    this.payCost(r.cost);
    if (r.out.tool) {
      this.tools[r.out.tool] = true;
      this.hooks.toastText(TOOLS.find((t) => t.id === r.out.tool).name + ' 制作完成', r.out.tool);
    } else {
      this.give(r.out.item, r.out.count);
    }
    this.stats.crafted++;
    this.audio.play('craft');
    this.hooks.hudDirty();
    return true;
  }

  // ------------------------------------------------------------ 建造
  setBuildMode(id) {
    if (this.buildMode === id) id = null;
    this.buildMode = id;
    this.buildCandidate = null;
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; }
    if (id) {
      this.ghost = makeBuildGhost(id, this.geos, this.M);
      this.scene.add(this.ghost);
      if (this.tool !== 'hammer') this._forceTool('hammer');
    }
    this.hooks.hudDirty();
  }

  _forceTool(id) {
    this.tool = id;
    for (const k of Object.keys(this.handTools)) this.handTools[k].visible = (k === id);
  }

  updateBuildCandidate() {
    const mode = this.buildMode;
    if (!mode) { this.buildCandidate = null; if (this.ghost) this.ghost.visible = false; return; }
    const fwd = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) };
    const ax = this.player.x + fwd.x * 2.4, az = this.player.z + fwd.z * 2.4;
    const def = BUILDS.find((b) => b.id === mode);
    let best = null;
    if (mode === 'foundation') {
      const cand = new Set();
      for (const t of this.tiles.values()) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = t.gx + dx, nz = t.gz + dz;
          const key = this.tileKey(nx, nz);
          if (this.tiles.has(key)) continue;
          const w = this.tileWorld(nx, nz);
          const dist = Math.hypot(w.x - this.player.x, w.z - this.player.z);
          if (dist > 6.5) continue;
          // 不能建在小岛陆地上
          if (this.island && this.island.heightAt(w.x - this.island.x, w.z - this.island.z) > 0.35) continue;
          const score = -Math.hypot(w.x - ax, w.z - az);
          if (!best || score > best.score) best = { gx: nx, gz: nz, score, x: w.x, z: w.z };
        }
      }
    } else {
      for (const t of this.tiles.values()) {
        if (t.structure) continue;
        const dx = t.x - this.player.x, dz = t.z - this.player.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 5.5 || dist < 0.9) continue;
        const dot = (dx * fwd.x + dz * fwd.z) / dist;
        if (dot < 0.25) continue;
        const score = dot * 2 - dist * 0.25 - Math.hypot(t.x - ax, t.z - az) * 0.35;
        if (!best || score > best.score) best = { gx: t.gx, gz: t.gz, score, x: t.x, z: t.z, tile: t };
      }
    }
    if (!best) {
      this.buildCandidate = null;
      if (this.ghost) this.ghost.visible = false;
      return;
    }
    const costOk = this.canAfford(def.cost);
    const cand = { type: mode, gx: best.gx, gz: best.gz, x: best.x, z: best.z, costOk, valid: costOk };
    this.buildCandidate = cand;
    if (this.ghost) {
      this.ghost.visible = true;
      this.ghost.position.set(best.x, mode === 'foundation' ? DECK_Y : DECK_Y, best.z);
      if (mode === 'foundation') this.ghost.rotation.y = 0;
      const col = costOk ? 0x7dffb0 : 0xff7c7c;
      this.ghost.traverse((o) => {
        if (o.isMesh) {
          if (!o.material.userData.ghost) { o.material = o.material.clone(); o.material.userData.ghost = true; }
          o.material.color.setHex(col);
        }
      });
    }
  }

  tryPlaceBuild() {
    const c = this.buildCandidate;
    if (!this.buildMode || !c) { this.audio.play('error'); return false; }
    const def = BUILDS.find((b) => b.id === this.buildMode);
    if (!this.canAfford(def.cost)) { this.audio.play('error'); this.hooks.toastText('材料不足', null); return false; }
    if (c.type === 'foundation') {
      const t = this.addTile(c.gx, c.gz, 0, Math.floor(Math.random() * 4));
      if (!t) return false;
    } else {
      const tile = this.tiles.get(this.tileKey(c.gx, c.gz));
      if (!tile || tile.structure) return false;
      if (Math.hypot(tile.x - this.player.x, tile.z - this.player.z) < 0.85) {
        this.hooks.toastText('离地基太近，无法放置', null);
        this.audio.play('error');
        return false;
      }
      this.placeStructure(tile, c.type);
    }
    this.payCost(def.cost);
    this.stats.built++;
    this.audio.play('build');
    this.swing = 0.35;
    this.hooks.hudDirty();
    this.setBuildMode(null);
    return true;
  }

  placeStructure(tile, type, stateData) {
    const mesh = makeStructure(type, this.M);
    tile.group.add(mesh);
    const st = { type, tile, mesh, ...this.defaultStructureState(type) };
    if (type === 'purifier') {
      st.fuel = stateData?.fuel ?? 0; st.progress = stateData?.progress ?? 0; st.waterReady = stateData?.waterReady ?? 0; st.steamT = 0;
    } else if (type === 'grill') {
      st.fuel = stateData?.fuel ?? 0; st.slots = [null, null, null]; st.smokeT = 0;
      if (stateData?.slots) {
        for (let i = 0; i < 3; i++) {
          const s = stateData.slots[i];
          if (s) { st.slots[i] = { ...s }; this.attachFoodMesh(st, i); }
        }
      }
    } else if (type === 'net') {
      st.stored = stateData?.stored ? { ...stateData.stored } : {};
      mesh.userData.bundle.visible = this.netCount(st) > 0;
    }
    tile.structure = st;
    return st;
  }

  defaultStructureState(type) {
    if (type === 'purifier') return { fuel: 0, progress: 0, waterReady: 0, steamT: 0 };
    if (type === 'grill') return { fuel: 0, slots: [null, null, null], smokeT: 0 };
    if (type === 'net') return { stored: {} };
    return {};
  }

  destroyStructure(tile) {
    const st = tile.structure;
    if (!st) return;
    tile.group.remove(st.mesh);
    tile.structure = null;
    if (this.hooks.onStructureGone) this.hooks.onStructureGone(st);
  }

  // ------------------------------------------------------------ 结构交互（净水器 / 烤架 / 收集网）
  netCount(st) { return Object.values(st.stored).reduce((s, n) => s + n, 0); }

  purifierAddFuel(st) {
    if (st.fuel >= PURIFIER.maxFuel - 1) { this.audio.play('error'); return false; }
    let item = null;
    if (this.count('plank') > 0) item = 'plank';
    else if (this.count('palm_leaf') > 0) item = 'palm_leaf';
    if (!item) { this.audio.play('error'); this.hooks.toastText('需要木板或棕榈叶当燃料', null); return false; }
    this.inventory[item]--;
    st.fuel = Math.min(PURIFIER.maxFuel, st.fuel + PURIFIER.fuelPerItem);
    this.audio.play('build');
    this.hooks.hudDirty();
    return true;
  }

  purifierCollect(st) {
    if (st.waterReady <= 0) { this.audio.play('error'); return false; }
    const n = st.waterReady;
    st.waterReady = 0;
    this.give('fresh_water', n);
    this.audio.play('pickup');
    this.hooks.hudDirty();
    return true;
  }

  grillAddFuel(st) {
    if (st.fuel >= GRILL.maxFuel - 1) { this.audio.play('error'); return false; }
    let item = null;
    if (this.count('plank') > 0) item = 'plank';
    else if (this.count('palm_leaf') > 0) item = 'palm_leaf';
    if (!item) { this.audio.play('error'); this.hooks.toastText('需要木板或棕榈叶当燃料', null); return false; }
    this.inventory[item]--;
    st.fuel = Math.min(GRILL.maxFuel, st.fuel + GRILL.fuelPerItem);
    this.audio.play('build');
    this.hooks.hudDirty();
    return true;
  }

  grillPut(st, itemId) {
    if (!COOK_MAP[itemId] || this.count(itemId) <= 0) { this.audio.play('error'); return false; }
    const i = st.slots.findIndex((s) => !s);
    if (i < 0) { this.audio.play('error'); return false; }
    this.inventory[itemId]--;
    st.slots[i] = { item: itemId, t: 0, state: 0 };
    this.attachFoodMesh(st, i);
    this.audio.play('click');
    this.hooks.hudDirty();
    return true;
  }

  attachFoodMesh(st, i) {
    const slot = st.slots[i];
    if (st.mesh.userData.foodMeshes[i]) { st.mesh.userData.slots[i].remove(st.mesh.userData.foodMeshes[i]); st.mesh.userData.foodMeshes[i] = null; }
    if (!slot) return;
    const mesh = makeFoodMesh(slot.item, this.M);
    st.mesh.userData.slots[i].add(mesh);
    st.mesh.userData.foodMeshes[i] = mesh;
    setFoodMeshState(mesh, slot.state);
  }

  grillTake(st, i) {
    const slot = st.slots[i];
    if (!slot) return false;
    if (slot.state === 0) { this.audio.play('error'); return false; }
    if (slot.state === 1) {
      this.give(COOK_MAP[slot.item], 1);
      this.audio.play('pickup');
    } else {
      this.hooks.toastText('烤焦了…只能丢掉', null);
      this.audio.play('error');
    }
    st.slots[i] = null;
    this.attachFoodMesh(st, i);
    this.hooks.hudDirty();
    return true;
  }

  netCollect(st) {
    const keys = Object.keys(st.stored).filter((k) => st.stored[k] > 0);
    if (!keys.length) { this.audio.play('error'); return false; }
    for (const k of keys) { this.give(k, st.stored[k]); st.stored[k] = 0; }
    st.mesh.userData.bundle.visible = false;
    this.audio.play('pickup');
    this.hooks.hudDirty();
    return true;
  }

  // ------------------------------------------------------------ 交互目标检测
  computeTarget() {
    const px = this.player.x, pz = this.player.z;
    const fwd = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) };
    let best = null;
    const consider = (kind, x, z, range, minDot, label, extra) => {
      const dx = x - px, dz = z - pz;
      const d = Math.hypot(dx, dz);
      if (d > range) return;
      const dot = d > 0.001 ? (dx * fwd.x + dz * fwd.z) / d : 1;
      if (dot < minDot) return;
      const score = dot * 1.4 - d * 0.16;
      if (!best || score > best.score) best = { kind, x, z, label, score, ...extra };
    };
    for (const t of this.tiles.values()) {
      if (t.structure) {
        const st = t.structure;
        let label = st.type === 'purifier' ? '使用净水器' : st.type === 'grill' ? '使用烤架' : `收取收集网 (${this.netCount(st)})`;
        consider('structure', t.x, t.z, 2.9, 0.1, label, { tile: t, structure: st });
      }
      if (t.bites > 0) consider('repair', t.x, t.z, 3.1, 0.0, `修理地基 (木板×1)`, { tile: t });
    }
    const isl = this.island;
    if (isl) {
      for (const tr of isl.trees) {
        if (tr.dead) continue;
        consider('tree', isl.x + tr.x, isl.z + tr.z, 3.4, 0.35, '砍伐棕榈树', { tree: tr });
      }
      for (const rk of isl.rocks) {
        if (rk.dead) continue;
        consider('rock', isl.x + rk.x, isl.z + rk.z, 2.7, 0.25, '开采岩石', { rock: rk });
      }
      for (const pl of isl.plants) {
        if (pl.picked) continue;
        const name = { potato: '挖土豆', beet: '拔甜菜', mango: '摘芒果' }[pl.fruitType] || '采摘';
        consider('plant', isl.x + pl.x, isl.z + pl.z, 2.6, 0.2, name, { plant: pl });
      }
      if (isl.crate && !isl.crate.opened) consider('crate', isl.x + isl.crate.x, isl.z + isl.crate.z, 2.8, 0.15, '打开物资箱', { crate: isl.crate });
    }
    return best;
  }

  interact() {
    if (this.state !== 'playing') return;
    const tg = this.target;
    if (!tg) return;
    if (tg.kind === 'structure') {
      this.audio.play('open');
      this.hooks.openStructure(tg.structure);
      return;
    }
    if (tg.kind === 'repair') {
      if (this.count('plank') <= 0) { this.hooks.toastText('没有木板，无法修理', null); this.audio.play('error'); return; }
      this.inventory.plank--;
      this.setTileBites(tg.tile, 0);
      this.audio.play('repair');
      this.hooks.toastText('地基已修好', 'plank');
      this.swing = 0.3;
      this.hooks.hudDirty();
      return;
    }
    if (tg.kind === 'tree') {
      const tr = tg.tree;
      tr.hits = (tr.hits || 0) + 1;
      this.audio.play('chop');
      this.swing = 0.3;
      this.give('palm_leaf', 1);
      tr.group.rotation.z = (Math.random() - 0.5) * 0.05;
      if (tr.hits >= 4) {
        tr.dead = true;
        if (tr.collider) tr.collider.dead = true;
        this.falling.push({ group: tr.group, t: 0, x: tr.x, z: tr.z, dir: Math.random() > 0.5 ? 1 : -1, isTree: true });
        this.give('plank', 3);
        this.give('coconut', 1 + Math.floor(Math.random() * 2));
        this.stats.treesChopped++;
        this.audio.play('treeFall');
        this.hooks.toastText('棕榈树倒下了', null);
        if (tr.collider) {
          const i = this.island.colliders.indexOf(tr.collider);
          if (i >= 0) this.island.colliders.splice(i, 1);
        }
      }
      return;
    }
    if (tg.kind === 'rock') {
      const rk = tg.rock;
      rk.hits = (rk.hits || 0) + 1;
      this.audio.play('rock');
      this.swing = 0.3;
      rk.group.position.x = rk.x + (Math.random() - 0.5) * 0.05;
      if (rk.hits >= 3) {
        rk.dead = true;
        this.island.group.remove(rk.group);
        if (rk.collider) {
          rk.collider.dead = true;
          const i = this.island.colliders.indexOf(rk.collider);
          if (i >= 0) this.island.colliders.splice(i, 1);
        }
        this.give('stone', 2 + Math.floor(Math.random() * 2));
      }
      return;
    }
    if (tg.kind === 'plant') {
      const pl = tg.plant;
      pl.picked = true;
      const f = pl.group.userData.fruit;
      if (f) f.visible = false;
      const map = { potato: ['potato', 2], beet: ['beet', 2], mango: ['mango', 2] };
      const [item, n] = map[pl.fruitType] || ['potato', 1];
      this.give(item, n);
      this.audio.play('pickup');
      return;
    }
    if (tg.kind === 'crate') {
      const c = tg.crate;
      c.opened = true;
      this.island.group.remove(c.group);
      this.give('scrap', 1); this.give('plastic', 1); this.give('plank', 1);
      const foods = ['potato', 'beet', 'mango', 'coconut'];
      this.give(foods[Math.floor(Math.random() * foods.length)], 1);
      this.audio.play('pickup');
      return;
    }
  }

  // ------------------------------------------------------------ 钩爪
  throwHook() {
    const hs = this.hook;
    if (hs.cooldown > 0 || hs.state !== 'idle') return;
    const y = this.player.yaw, p = this.player.pitch;
    const dir = new THREE.Vector3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)).normalize();
    const right = new THREE.Vector3(Math.cos(y), 0, -Math.sin(y));
    const camPos = new THREE.Vector3(this.player.x, this.player.feetY + EYE, this.player.z);
    hs.pos.copy(camPos).addScaledVector(dir, 0.55).addScaledVector(right, 0.2);
    hs.pos.y -= 0.15;
    hs.vel.copy(dir).multiplyScalar(14.5);
    hs.vel.y += 2.3;
    hs.state = 'flying'; hs.t = 0; hs.target = null; hs.cooldown = 0.35; hs.startPos = hs.pos.clone();
    this.hookMesh.visible = true;
    this.ropeLine.visible = true;
    if (this.handTools.hook) this.handTools.hook.visible = false;
    this.swing = 0.32;
    this.audio.play('throw');
  }

  retractHook() {
    const hs = this.hook;
    hs.state = 'return'; hs.t = 0; hs.target = null;
  }

  updateHook(dt) {
    const hs = this.hook;
    if (hs.cooldown > 0) hs.cooldown -= dt;
    const t = this.time;
    const handPos = new THREE.Vector3(
      this.player.x + Math.cos(this.player.yaw) * 0.24 - Math.sin(this.player.yaw) * 0.5,
      this.player.feetY + EYE - 0.2,
      this.player.z - Math.sin(this.player.yaw) * 0.24 - Math.cos(this.player.yaw) * 0.5
    );
    if (hs.state === 'idle') {
      this.hookMesh.visible = false;
      if (this.fishing.state === 'idle') this.ropeLine.visible = false;
      if (this.handTools.hook) this.handTools.hook.visible = (this.tool === 'hook');
      return;
    }
    if (hs.state === 'flying') {
      hs.t += dt;
      hs.vel.y -= 12.5 * dt;
      hs.pos.addScaledVector(hs.vel, dt);
      this.hookMesh.position.copy(hs.pos);
      this.hookMesh.rotation.x += dt * 9;
      let hit = null;
      for (const d of this.debrisList) {
        if (d.collected) continue;
        const dx = d.x - hs.pos.x, dz = d.z - hs.pos.z;
        if (dx * dx + dz * dz < Math.pow(d.radius + 0.35, 2) && Math.abs(hs.pos.y - (d.y + 0.25)) < 1.3) { hit = d; break; }
      }
      if (hit) {
        hs.target = hit; hs.state = 'reel'; hs.t = 0;
        this.audio.play('hookHit');
        this.fx.splash({ x: hit.x, y: 0.05, z: hit.z }, 0.45);
      } else {
        const wy = waveHeight(hs.pos.x, hs.pos.z, t);
        const dist = hs.pos.distanceTo(hs.startPos);
        if (hs.pos.y < wy - 0.02) {
          this.fx.splash({ x: hs.pos.x, y: wy, z: hs.pos.z }, 0.55);
          this.audio.play('splash');
          hs.state = 'return'; hs.t = 0;
        } else if (hs.t > 1.5 || dist > 17) {
          hs.state = 'return'; hs.t = 0;
        }
      }
      this._updateRope(handPos, hs.pos, 0.22);
      return;
    }
    if (hs.state === 'reel') {
      const d = hs.target;
      if (!d || d.collected) { hs.state = 'return'; hs.t = 0; return; }
      hs.t += dt / 0.95;
      const k = Math.min(1, hs.t);
      const fwd = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) };
      const tx = this.player.x + fwd.x * 1.15, tz = this.player.z + fwd.z * 1.15;
      const sx = d.x, sz = d.z;
      d.x = sx + (tx - sx) * k;
      d.z = sz + (tz - sz) * k;
      if (k >= 1) {
        this.claimDebris(d);
        hs.state = 'return'; hs.t = 0; hs.target = null;
      } else {
        hs.pos.set(d.x, d.y + 0.2, d.z);
        this.hookMesh.position.copy(hs.pos);
      }
      this._updateRope(handPos, hs.pos, 0.06);
      return;
    }
    if (hs.state === 'return') {
      hs.t += dt / 0.28;
      const k = Math.min(1, hs.t);
      hs.pos.lerp(handPos, k * 0.55 + 0.1);
      this.hookMesh.position.copy(hs.pos);
      this._updateRope(handPos, hs.pos, 0.1 * (1 - k));
      if (k >= 1) {
        hs.state = 'idle';
        this.hookMesh.visible = false; this.ropeLine.visible = false;
        if (this.handTools.hook) this.handTools.hook.visible = (this.tool === 'hook');
      }
    }
  }

  _updateRope(start, end, sag) {
    const pos = this.ropeLine.geometry.attributes.position;
    const n = pos.count;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = start.x + (end.x - start.x) * t;
      const y = start.y + (end.y - start.y) * t - Math.sin(Math.PI * t) * sag;
      const z = start.z + (end.z - start.z) * t;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }

  // ------------------------------------------------------------ 钓鱼
  castRod() {
    const f = this.fishing;
    if (f.state !== 'idle') return false;
    const yaw = this.player.yaw;
    let dist = 7.5;
    const tx = this.player.x - Math.sin(yaw) * dist, tz = this.player.z - Math.cos(yaw) * dist;
    // 落点不能在木筏或小岛上
    for (let k = 0; k < 4; k++) {
      const d = 7.5 + k * 2.5;
      const x = this.player.x - Math.sin(yaw) * d, z = this.player.z - Math.cos(yaw) * d;
      if (this.supportAt(x, z, true) === null) { f.target.set(x, 0, z); dist = d; break; }
      f.target.set(tx, 0, tz);
    }
    f.state = 'cast'; f.t = 0; f.wait = 3.2 + Math.random() * 4.3; f.biteT = 0;
    this.bobber.visible = true;
    this.ropeLine.visible = true;
    this.swing = 0.3;
    this.audio.play('cast');
    return true;
  }

  cancelFishing() {
    const f = this.fishing;
    if (f.state === 'idle') return;
    f.state = 'idle';
    this.bobber.visible = false; this.ropeLine.visible = false;
    this.hooks.hudDirty();
  }

  updateFishing(dt) {
    const f = this.fishing;
    if (f.state === 'idle') return;
    const tool = this.handTools.rod;
    const tip = new THREE.Vector3();
    if (tool && tool.userData.tip) tool.userData.tip.getWorldPosition(tip); else tip.copy(this.camera.position);
    const t = this.time;
    if (f.state === 'cast') {
      f.t += dt / 0.45;
      const k = Math.min(1, f.t);
      const px = tip.x + (f.target.x - tip.x) * k;
      const pz = tip.z + (f.target.z - tip.z) * k;
      const py = tip.y + (waveHeight(f.target.x, f.target.z, t) - tip.y) * k + Math.sin(k * Math.PI) * 1.4;
      this.bobber.position.set(px, py, pz);
      this._updateRope(tip, this.bobber.position, 0.02 + 0.1 * Math.sin(k * Math.PI));
      if (k >= 1) { f.state = 'wait'; this.fx.splash({ x: f.target.x, y: 0.05, z: f.target.z }, 0.5); this.audio.play('splash'); }
      return;
    }
    const wy = waveHeight(f.target.x, f.target.z, t);
    if (f.state === 'wait') {
      f.t += dt;
      this.bobber.position.set(f.target.x, wy + 0.04 + Math.sin(t * 2.2) * 0.02, f.target.z);
      this._updateRope(tip, this.bobber.position, 0.14);
      if (f.t >= f.wait) {
        f.state = 'bite'; f.biteT = 1.55;
        this.audio.play('fishBite');
        this.hooks.toastText('鱼上钩了！快收杆', 'raw_fish');
        this.hooks.hudDirty();
      }
      return;
    }
    if (f.state === 'bite') {
      f.biteT -= dt;
      this.bobber.position.set(f.target.x + Math.sin(t * 30) * 0.04, wy - 0.16 + Math.sin(t * 38) * 0.05, f.target.z);
      this._updateRope(tip, this.bobber.position, 0.02);
      if (f.biteT <= 0) {
        this.cancelFishing();
        this.hooks.toastText('鱼跑掉了…', null);
        this.audio.play('error');
      }
      return;
    }
    if (f.state === 'reel') {
      f.t += dt / 0.45;
      const k = Math.min(1, f.t);
      this.bobber.position.lerp(tip, k * 0.3 + 0.05);
      this._updateRope(tip, this.bobber.position, 0.02);
      if (k >= 1) this.cancelFishing();
    }
  }

  tryCatchFish() {
    const f = this.fishing;
    if (f.state !== 'bite') return false;
    this.audio.play('fishCatch');
    this.stats.fishCaught++;
    const r = Math.random();
    if (r < 0.62) this.give('raw_fish', 1);
    else if (r < 0.82) this.give('raw_fish', 2);
    else if (r < 0.92) this.give('plastic', 1);
    else this.give('scrap', 1);
    f.state = 'reel'; f.t = 0; f.biteT = 0;
    this.fx.splash({ x: f.target.x, y: 0.05, z: f.target.z }, 0.7);
    return true;
  }

  // ------------------------------------------------------------ 木矛
  thrustSpear() {
    if (this.spear.cooldown > 0) return;
    this.spear.cooldown = 0.5; this.spear.anim = 0.34;
    this.audio.play('spear');
    const s = this.shark;
    if (!s) return;
    const fwd = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) };
    const dx = s.pos.x - this.player.x, dz = s.pos.z - this.player.z;
    const d = Math.hypot(dx, dz);
    if (d < 4.1 && (dx * fwd.x + dz * fwd.z) / Math.max(d, 0.01) > 0.35) {
      this.hitShark();
    }
  }

  hitShark() {
    const s = this.shark;
    if (!s || s.state === 'flee') return;
    s.hp--;
    this.audio.play('sharkHit');
    this.fx.splash({ x: s.pos.x, y: 0.05, z: s.pos.z }, 1.1);
    s.stun = 1.1;
    const d = Math.hypot(s.pos.x, s.pos.z) || 1;
    s.pos.x += (s.pos.x / d) * 0.9; s.pos.z += (s.pos.z / d) * 0.9;
    if (s.hp <= 0) {
      s.state = 'flee'; s.fleeT = 18;
      s.timer = SHARK.attackMin + Math.random() * (SHARK.attackMax - SHARK.attackMin);
      this.give('raw_shark', 2);
      this.stats.sharksRepelled++;
      this.audio.play('sharkFlee');
      this.hooks.toastText('鲨鱼被赶跑了！', 'spear');
    } else {
      this.hooks.toastText(`击中鲨鱼！再捅 ${s.hp} 下`, 'spear');
    }
  }

  // ------------------------------------------------------------ 小岛
  spawnIsland() {
    if (this.island) return;
    const R = 10.5 + Math.random() * 3.5;
    const seed = Math.floor(Math.random() * 1e6) + 1;
    const heightAt = makeIslandHeight(R, seed);
    const vis = buildIslandVisual({ R, heightAt, seed, M: this.M, T: this.T });
    // 小岛沿木筏侧面的航道漂过（不会穿过木筏）；靠岸时再横移停到木筏正前方
    const side = Math.random() < 0.5 ? -1 : 1;
    const laneX = side * (R * 0.88 + 5.2);
    const x = laneX;
    const z = -(R * 0.88 + 62);
    vis.group.position.set(x, 0, z);
    this.scene.add(vis.group);
    const isl = {
      R, seed, x, z, laneX, leaving: false, group: vis.group, heightAt, trees: vis.trees, rocks: vis.rocks, plants: vis.plants,
      crate: vis.crate, colliders: [], docked: false, dockTargetZ: -(R * 0.88 + 1.25), removed: false,
      treesData: vis.trees, rocksData: vis.rocks,
    };
    for (const tr of isl.trees) { tr.collider = { x: x + tr.x, z: z + tr.z, r: 0.34, dead: false }; isl.colliders.push(tr.collider); tr.collider.ref = tr; }
    for (const rk of isl.rocks) { rk.collider = { x: x + rk.x, z: z + rk.z, r: 0.55, dead: false }; isl.colliders.push(rk.collider); rk.collider.ref = rk; }
    this.island = isl;
    this.hooks.toastText('前方发现小岛！', null);
  }

  removeIsland() {
    if (!this.island) return;
    this.scene.remove(this.island.group);
    this.island = null;
    this.docked = false;
  }

  toggleDock() {
    const isl = this.island;
    if (!isl) return;
    if (!isl.docked) {
      isl.docked = true;
      this.docked = true;
      isl.zi = isl.z;
      this.audio.play('dock');
      this.hooks.toastText('已抛锚靠岸，按 F 可以再次启航', null);
    } else {
      isl.docked = false;
      this.docked = false;
      isl.leaving = true;
      this.islandTimer = 40 + Math.random() * 25;
      this.audio.play('dock');
      this.hooks.toastText('启航，继续漂流', null);
    }
    this.hooks.hudDirty();
  }

  updateIsland(dt, t) {
    const isl = this.island;
    if (!isl) {
      if (!this.islandSpawnedOnce) {
        this.islandTimer -= dt;
        if (this.islandTimer <= 0) { this.spawnIsland(); this.islandSpawnedOnce = true; }
      } else {
        this.islandTimer -= dt;
        if (this.islandTimer <= 0) this.spawnIsland();
      }
      this.world.setShore(0, 0, 10, false);
      return;
    }
    if (isl.docked) {
      // 缓动靠到木筏正前方
      isl.z += (isl.dockTargetZ - isl.z) * Math.min(1, dt * 1.9);
      isl.x += (0 - isl.x) * Math.min(1, dt * 1.9);
    } else if (isl.leaving) {
      // 先横移离开木筏正前方，再继续向前漂
      isl.x += (isl.laneX - isl.x) * Math.min(1, dt * 1.7);
      isl.z += (isl.dockTargetZ - 1.4 - isl.z) * Math.min(1, dt * 1.5);
      if (Math.abs(isl.x - isl.laneX) < 0.7) { isl.x = isl.laneX; isl.leaving = false; }
    } else if (!this.docked) {
      isl.x += (isl.laneX - isl.x) * Math.min(1, dt * 2.0);
      isl.z += DRIFT_SPEED * dt;
    }
    isl.group.position.set(isl.x, 0, isl.z);
    // 同步碰撞体世界坐标
    for (const tr of isl.trees) if (tr.collider) { tr.collider.x = isl.x + tr.x; tr.collider.z = isl.z + tr.z; }
    for (const rk of isl.rocks) if (rk.collider) { rk.collider.x = isl.x + rk.x; rk.collider.z = isl.z + rk.z; }
    // 小岛岸线浪花
    const near = isl.z > -(isl.R * 0.88 + 40);
    this.world.setShore(isl.x, isl.z, isl.R * 0.86, near);
    // 浮动植被（树倒下动画）
    // 岛屿驶离后移除
    if (!isl.docked && !isl.leaving && isl.z - isl.R * 0.5 > 10) {
      this.removeIsland();
      this.islandTimer = 45 + Math.random() * 30;
    }
  }

  // ------------------------------------------------------------ 鲨鱼 AI
  updateShark(dt, t) {
    const s = this.shark;
    if (!s) return;
    if (s.stun > 0) s.stun -= dt;
    const w = (x, z) => waveHeight(x, z, t);
    if (s.state === 'circle') {
      s.timer -= dt;
      s.angle += (s.dir * 0.36 / Math.max(s.radius, 6)) * dt;
      const tx = Math.cos(s.angle) * s.radius, tz = Math.sin(s.angle) * s.radius;
      s.pos.x += (tx - s.pos.x) * Math.min(1, dt * 2);
      s.pos.z += (tz - s.pos.z) * Math.min(1, dt * 2);
      const vx = -Math.sin(s.angle) * s.dir * 0.36;
      const vz = Math.cos(s.angle) * s.dir * 0.36;
      s.yaw = lerpAngle(s.yaw, Math.atan2(vx, vz), Math.min(1, dt * 3));
      s.pos.y += ((w(s.pos.x, s.pos.z) - 1.12) - s.pos.y) * Math.min(1, dt * 3);
      s.pitch += (0 - s.pitch) * Math.min(1, dt * 3);
      s.roll += (Math.sin(t * 1.4) * 0.12 - s.roll) * Math.min(1, dt * 2);
      if (s.timer <= 0 && !this.docked) this.startSharkAttack();
    } else if (s.state === 'approach') {
      const dx = s.attackPoint.x - s.pos.x, dz = s.attackPoint.z - s.pos.z;
      const d = Math.hypot(dx, dz);
      const sp = s.stun > 0 ? 0 : 4.6;
      if (d > 0.25) {
        s.pos.x += (dx / d) * sp * dt; s.pos.z += (dz / d) * sp * dt;
      }
      s.yaw = lerpAngle(s.yaw, Math.atan2(dx, dz), Math.min(1, dt * 5));
      s.pos.y += ((w(s.pos.x, s.pos.z) - 0.7) - s.pos.y) * Math.min(1, dt * 2);
      s.roll += (0 - s.roll) * Math.min(1, dt * 3);
      if (d <= 0.3 && s.stun <= 0) {
        s.state = 'bite'; s.biteT = 0; s.biteTick = 0.7; s.biteCount = 0;
      }
    } else if (s.state === 'bite') {
      s.biteT += dt;
      s.pos.y += ((w(s.pos.x, s.pos.z) - 0.34) - s.pos.y) * Math.min(1, dt * 5);
      s.pitch += (-0.32 - s.pitch) * Math.min(1, dt * 5);
      s.roll = Math.sin(s.biteT * 16) * 0.22;
      if (s.biteT > 0.55 && s.biteT < 0.95) s.pos.z += Math.sin(s.biteT * 40) * 0.012;
      s.biteTick -= dt;
      if (s.biteTick <= 0) {
        s.biteTick = SHARK.biteInterval;
        this.sharkBiteTile(s.tile);
        if (s.state !== 'bite') return;
      }
      if (s.biteT > 6.5) { this.endSharkAttack(); }
      // 若目标地块已被摧毁
      if (s.tile && !this.tiles.has(this.tileKey(s.tile.gx, s.tile.gz))) { this.endSharkAttack(); }
    } else if (s.state === 'retreat') {
      const tx = Math.cos(s.angle) * s.radius, tz = Math.sin(s.angle) * s.radius;
      const dx = tx - s.pos.x, dz = tz - s.pos.z, d = Math.hypot(dx, dz) || 1;
      s.pos.x += (dx / d) * 4.5 * dt; s.pos.z += (dz / d) * 4.5 * dt;
      s.yaw = lerpAngle(s.yaw, Math.atan2(dx, dz), Math.min(1, dt * 5));
      s.pos.y += ((w(s.pos.x, s.pos.z) - 1.12) - s.pos.y) * Math.min(1, dt * 2);
      s.pitch += (0 - s.pitch) * Math.min(1, dt * 3);
      s.roll += (0 - s.roll) * Math.min(1, dt * 3);
      if (d < 0.8) {
        s.state = 'circle'; s.hp = 3;
        s.timer = SHARK.attackMin + Math.random() * (SHARK.attackMax - SHARK.attackMin);
      }
    } else if (s.state === 'flee') {
      s.fleeT -= dt;
      const d = Math.hypot(s.pos.x, s.pos.z) || 1;
      s.pos.x += (s.pos.x / d) * 7 * dt; s.pos.z += (s.pos.z / d) * 7 * dt;
      s.yaw = lerpAngle(s.yaw, Math.atan2(s.pos.x, s.pos.z), Math.min(1, dt * 6));
      s.pos.y += ((w(s.pos.x, s.pos.z) - 1.3) - s.pos.y) * Math.min(1, dt * 2);
      s.pitch += (0 - s.pitch) * Math.min(1, dt * 3);
      s.roll += (0 - s.roll) * Math.min(1, dt * 3);
      if (s.fleeT <= 0) {
        s.state = 'retreat';
        s.angle = Math.atan2(s.pos.z, s.pos.x);
        s.radius = SHARK.circleMin + 3; s.hp = 3; s.tile = null;
      }
    }
    // 尾迹水花
    if (s.state !== 'bite' && s.state !== 'retreat') {
      s.wakeT = (s.wakeT || 0) - dt;
      if (s.wakeT <= 0) {
        s.wakeT = 0.2;
        const bx = s.pos.x - Math.sin(s.yaw) * 1.6, bz = s.pos.z - Math.cos(s.yaw) * 1.6;
        this.fx.emit({ x: bx, y: 0.12, z: bz }, { count: 1, life: 0.8, size0: 0.22, size1: 0.9, color: 0xe8fbff, opacity: 0.3, vel: [0, 0.25, 0], spread: 0.55, lift: 0.4 });
      }
    }
    // 应用显示
    s.group.position.copy(s.pos);
    s.group.rotation.set(s.pitch, s.yaw, s.roll, 'YXZ');
    const u = s.group.userData;
    const spd = s.state === 'bite' ? 11 : 4.5;
    u.tail.rotation.y = Math.sin(t * spd) * (s.state === 'bite' ? 0.5 : 0.32);
    u.jaw.rotation.x = s.state === 'bite' ? 0.25 + Math.max(0, Math.sin(s.biteT * 16)) * 0.25 : 0.04;
    u.bodyG.position.x = Math.sin(t * spd * 0.5) * 0.04;
  }

  startSharkAttack() {
    const s = this.shark;
    let edges = this.edgeTiles();
    if (!edges.length) { s.timer = 8; return; }
    // 优先没有被结构占据的地块，且当前站在上面的地块少一点
    const clean = edges.filter((t) => !t.structure);
    if (clean.length) edges = clean;
    const tile = edges[Math.floor(Math.random() * edges.length)];
    const len = Math.hypot(tile.x, tile.z) || 1;
    s.attackPoint.set(tile.x + (tile.x / len) * 2.25, 0, tile.z + (tile.z / len) * 2.25);
    s.angle = Math.atan2(s.attackPoint.z, s.attackPoint.x);
    s.radius = Math.min(SHARK.circleMax, Math.max(SHARK.circleMin, Math.hypot(s.attackPoint.x, s.attackPoint.z) + 1.5));
    s.tile = tile;
    s.state = 'approach'; s.hp = 3; s.stun = 0;
    this.audio.play('sharkWarn');
    this.hooks.toastText('鲨鱼朝木筏游来了！用木矛赶走它', 'spear');
  }

  endSharkAttack() {
    const s = this.shark;
    s.state = 'retreat'; s.tile = null; s.hp = 3;
    s.timer = SHARK.attackMin + Math.random() * (SHARK.attackMax - SHARK.attackMin);
  }

  sharkBiteTile(tile) {
    const s = this.shark;
    if (!tile || !this.tiles.has(this.tileKey(tile.gx, tile.gz))) { this.endSharkAttack(); return; }
    this.audio.play('sharkBite');
    this.shake = Math.max(this.shake, 0.22);
    this.fx.splash({ x: this.shark.pos.x, y: 0.1, z: this.shark.pos.z }, 1.0);
    tile.bites += 1;
    if (tile.bites >= SHARK.bitesToBreak) {
      // 摧毁地基
      const onTile = Math.abs(this.player.x - tile.x) < 1.0 && Math.abs(this.player.z - tile.z) < 1.0;
      this.removeTile(tile);
      this.hooks.toastText('一块地基被鲨鱼咬碎了！', null);
      if (onTile) {
        this.damagePlayer(18);
        this._respawnToNearestTile();
      }
      this.endSharkAttack();
    } else {
      this.setTileBites(tile, tile.bites);
      this.hooks.toastText(`地基被咬了！(${tile.bites}/3) 靠近按 E 修理`, 'plank');
    }
  }

  _respawnToNearestTile() {
    let best = null, bd = 1e9;
    for (const t of this.tiles.values()) {
      const d = Math.hypot(t.x - this.player.x, t.z - this.player.z);
      if (d < bd) { bd = d; best = t; }
    }
    if (best) { this.player.x = best.x; this.player.z = best.z; }
    this.player.feetY = DECK_Y;
  }

  damagePlayer(n) {
    this.vitals.health = clamp(this.vitals.health - n, 0, 100);
    this.shake = Math.max(this.shake, 0.25);
    this.hooks.hudDirty();
    if (this.vitals.health <= 0) this.die();
  }

  die() {
    if (this.state !== 'playing') return;
    this.state = 'dead';
    this.audio.play('death');
    this.hooks.stateChanged();
  }

  respawn() {
    this.vitals.health = 60;
    this.vitals.hunger = Math.max(this.vitals.hunger, 50);
    this.vitals.thirst = Math.max(this.vitals.thirst, 50);
    this._respawnToNearestTile();
    this.state = 'playing';
    this.save();
    this.hooks.stateChanged();
  }

  // ------------------------------------------------------------ 移动与支撑面
  supportAt(x, z, includeRaft = true) {
    const isl = this.island;
    if (isl) {
      const lx = x - isl.x, lz = z - isl.z;
      if (Math.hypot(lx, lz) < isl.R * 1.08) {
        const h = isl.heightAt(lx, lz);
        if (h > 0.04) return h;
      }
    }
    if (includeRaft) {
      for (const t of this.tiles.values()) {
        if (Math.abs(x - t.x) < 1.015 && Math.abs(z - t.z) < 1.015) return DECK_Y;
      }
    }
    return null;
  }

  blockedAt(x, z) {
    for (const t of this.tiles.values()) {
      if (t.structure && Math.hypot(x - t.x, z - t.z) < 0.58) return true;
    }
    const isl = this.island;
    if (isl) {
      for (const c of isl.colliders) {
        if (c.dead) continue;
        const cx = isl.x + c.ref.x, cz = isl.z + c.ref.z;
        if (Math.hypot(x - cx, z - cz) < c.r + 0.3) return true;
      }
    }
    return false;
  }

  updateMovement(dt) {
    const p = this.player;
    let mx = this.moveInput.x, my = this.moveInput.y;
    const mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; }
    const moving = Math.hypot(mx, my) > 0.08;
    const speed = 4.35;
    const fwd = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
    const right = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    let dx = (fwd.x * my + right.x * mx) * speed * dt;
    let dz = (fwd.z * my + right.z * mx) * speed * dt;
    if (moving) {
      // 两步细分，避免高速穿透
      for (let s = 0; s < 2; s++) {
        const nx = p.x + dx / 2, nz = p.z + dz / 2;
        const sup = this.supportAt(nx, nz);
        if (sup !== null && !this.blockedAt(nx, nz) && Math.abs(sup - p.feetY) < 1.25) {
          p.x = nx; p.z = nz;
        } else if (sup !== null && !this.blockedAt(nx, nz)) {
          p.x = nx; p.z = nz;
        } else {
          // 单轴滑动（只在该轴确实有位移时尝试）
          if (Math.abs(dx) > 1e-4) {
            const sx = p.x + dx / 2, sz = p.z;
            const sy1 = this.supportAt(sx, sz);
            if (sy1 !== null && !this.blockedAt(sx, sz) && Math.abs(sy1 - p.feetY) < 1.25) { p.x = sx; continue; }
          }
          if (Math.abs(dz) > 1e-4) {
            const sx2 = p.x, sz2 = p.z + dz / 2;
            const sy2 = this.supportAt(sx2, sz2);
            if (sy2 !== null && !this.blockedAt(sx2, sz2) && Math.abs(sy2 - p.feetY) < 1.25) { p.z = sz2; continue; }
          }
          // 跨越木筏与小岛之间的窄缝
          const stepLen = Math.hypot(dx, dz) / 2 || 0.001;
          const gx = p.x + (dx / stepLen) * 0.95, gz = p.z + (dz / stepLen) * 0.95;
          const gs = this.supportAt(gx, gz);
          if (gs !== null && !this.blockedAt(gx, gz) && Math.abs(gs - p.feetY) < 1.15) {
            p.x = gx; p.z = gz;
          }
          break;
        }
      }
    }
    const sup = this.supportAt(p.x, p.z);
    if (sup !== null) p.feetY += (sup - p.feetY) * Math.min(1, dt * 14);
    p.bobAmp += ((moving ? 1 : 0) - p.bobAmp) * Math.min(1, dt * 8);
    if (moving) p.bob += dt * 9.2;
    // 防掉海：若处于无支撑位置，拉回最近地基
    if (sup === null) {
      let best = null, bd = 1e9;
      for (const t of this.tiles.values()) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = t; } }
      if (best) { p.x += (best.x - p.x) * Math.min(1, dt * 8); p.z += (best.z - p.z) * Math.min(1, dt * 8); }
    }
  }

  updateRaftShore() {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, any = false;
    const h = TILE / 2;
    for (const tile of this.tiles.values()) {
      any = true;
      if (tile.x - h < minX) minX = tile.x - h;
      if (tile.x + h > maxX) maxX = tile.x + h;
      if (tile.z - h < minZ) minZ = tile.z - h;
      if (tile.z + h > maxZ) maxZ = tile.z + h;
    }
    if (!any) { this.world.setRaftShore(0, 0, 1, 1, false); return; }
    this.world.setRaftShore((minX + maxX) / 2, (minZ + maxZ) / 2, (maxX - minX) / 2, (maxZ - minZ) / 2, true);
  }

  // ------------------------------------------------------------ 每帧更新
  update(dt) {
    this.time += dt;
    const t = this.time;
    if (this.state === 'menu') {
      this.updateAmbient(dt, t, true);
      return;
    }
    if (this.state !== 'playing') { this.fx.update(dt); return; }

    this.elapsed += dt;
    this.tod += dt;
    if (this.tod >= DAY_LENGTH) { this.tod -= DAY_LENGTH; this.day++; }

    // 昼夜
    this.world.setTime(this.hours());
    this.updateRaftShore();

    // 移动 / 视角
    this.updateMovement(dt);

    // 世界漂流
    if (!this.docked) {
      for (const d of this.debrisList) d.z += DRIFT_SPEED * dt;
    }
    this.updateIsland(dt, t);
    this.updateShark(dt, t);
    this.updateDebris(dt, t);
    this.updateStructures(dt, t);
    this.updateFalling(dt);

    // 海流中的新漂浮物
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.5 + Math.random() * 1.4;
      if (this.debrisList.length < this.debrisBudget) {
        const x = (Math.random() - 0.5) * 24;
        const z = -40 - Math.random() * 8;
        this.spawnDebris(this.pickDebrisType(), x, z);
      }
    }

    // 工具逻辑
    this.updateHook(dt);
    this.updateFishing(dt);
    if (this.spear.cooldown > 0) this.spear.cooldown -= dt;
    if (this.spear.anim > 0) this.spear.anim -= dt;
    if (this.swing > 0) this.swing -= dt;

    // 目标与提示
    this.target = this.computeTarget();
    this.prompt = this.target ? { key: 'E', text: this.target.label } : null;
    const isl = this.island;
    this.dockPrompt = isl ? (isl.docked ? '启航' : (isl.z > -(isl.R * 0.88 + 12) && isl.z < -(isl.R * 0.88 + 0.4) ? '靠岸停靠' : null)) : null;

    // 建造幽灵
    if (this.buildMode) this.updateBuildCandidate();

    // 受击抖动衰减
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.6);

    // 生命体征
    if (this.state === 'playing') {
      this.vitals.hunger = clamp(this.vitals.hunger - 0.115 * dt, 0, 100);
      this.vitals.thirst = clamp(this.vitals.thirst - 0.14 * dt, 0, 100);
      if (this.vitals.hunger <= 0 || this.vitals.thirst <= 0) {
        this.vitals.health = clamp(this.vitals.health - 2.4 * dt, 0, 100);
        if (this.vitals.health <= 0) this.die();
      }
    }

    // 摄像机真实世界矩阵先更新，供手持工具锚点使用
    this.updateCamera(this.camera, t, 'play');

    // 提示文本
    this.aimHint = this.getAimHint();

    // 音效环境
    this.audio.update(dt, { day: this.world.state.day });

    this.fx.update(dt);

    // 自动存档
    this.saveTimer += dt;
    if (this.saveTimer > 8) { this.saveTimer = 0; this.save(); }
  }

  updateAmbient(dt, t, menuMode) {
    // 主菜单：世界缓慢流动，仅做氛围
    for (const d of this.debrisList) d.z += DRIFT_SPEED * 0.55 * dt;
    this.updateDebris(dt, t);
    if (this.shark) {
      this.shark.angle += this.shark.dir * 0.05 * dt * 4;
      const s = this.shark;
      const tx = Math.cos(s.angle) * 12, tz = Math.sin(s.angle) * 12 - 2;
      s.pos.x += (tx - s.pos.x) * Math.min(1, dt * 1.2);
      s.pos.z += (tz - s.pos.z) * Math.min(1, dt * 1.2);
      s.yaw = lerpAngle(s.yaw, Math.atan2(tx - s.pos.x, tz - s.pos.z), Math.min(1, dt * 2));
      s.pos.y = waveHeight(s.pos.x, s.pos.z, t) - 1.12;
      s.group.position.copy(s.pos);
      s.group.rotation.set(0, s.yaw, Math.sin(t) * 0.1, 'YXZ');
      s.group.userData.tail.rotation.y = Math.sin(t * 3.2) * 0.28;
    }
    this.world.setTime(this.hours());
    this.updateRaftShore();
    this.fx.update(dt);
    this.updateCamera(this.camera, t, 'menu');
  }

  updateDebris(dt, t) {
    for (let i = this.debrisList.length - 1; i >= 0; i--) {
      const d = this.debrisList[i];
      if (d.collected) continue;
      if (d.z > 13 || d.z < -58) {
        this.scene.remove(d.group);
        this.debrisList.splice(i, 1);
        continue;
      }
      // 收集网拦截
      let captured = false;
      for (const tl of this.tiles.values()) {
        const st = tl.structure;
        if (st && st.type === 'net') {
          if (Math.hypot(d.x - tl.x, d.z - tl.z) < 1.45 && this.netCount(st) < 10) {
            const loot = this.debrisLoot(d.type);
            for (const k of Object.keys(loot)) st.stored[k] = (st.stored[k] || 0) + loot[k];
            st.mesh.userData.bundle.visible = true;
            d.collected = true;
            this.scene.remove(d.group);
            this.debrisList.splice(i, 1);
            this.audio.play('pickup');
            captured = true;
            break;
          }
        }
      }
      if (captured) continue;
      const wy = waveHeight(d.x, d.z, t);
      d.y = wy;
      d.group.position.set(d.x, wy * 0.92 + Math.sin(t * 1.6 + d.phase) * 0.025 - 0.01, d.z);
      d.group.rotation.set(Math.cos(t * 0.9 + d.phase) * 0.07, d.rot + t * 0.05, Math.sin(t * 1.1 + d.phase) * 0.08);
    }
  }

  updateStructures(dt, t) {
    for (const tile of this.tiles.values()) {
      const st = tile.structure;
      if (!st) continue;
      if (st.type === 'purifier') {
        const running = st.fuel > 0 && st.waterReady < PURIFIER.maxReady;
        if (running) {
          st.fuel = Math.max(0, st.fuel - dt);
          st.progress += dt / PURIFIER.cookTime;
          st.steamT -= dt;
          if (st.steamT <= 0) {
            st.steamT = 0.5;
            this.fx.smoke({ x: tile.x + (Math.random() - 0.5) * 0.15, y: DECK_Y + 1.1, z: tile.z + (Math.random() - 0.5) * 0.15 }, 'steam');
          }
          if (st.progress >= 1) {
            st.progress = 0; st.waterReady = Math.min(PURIFIER.maxReady, st.waterReady + 1);
            this.audio.play('consume');
            this.hooks.toastText('净水器产出 1 份淡水', 'fresh_water');
            this.hooks.hudDirty();
          }
        }
        const u = st.mesh.userData;
        const lvl = clamp(st.waterReady * 0.5 + st.progress * 0.5, 0.02, 1);
        u.water.scale.y = Math.max(0.02, lvl);
        u.water.position.y = 0.25 + 0.30 * lvl;
        u.water.visible = lvl > 0.03 || running;
        u.ember.visible = running;
        if (running) {
          st.emberT = (st.emberT || 0) - dt;
          if (st.emberT <= 0) {
            st.emberT = 0.24;
            this.fx.emit({ x: tile.x + (Math.random() - 0.5) * 0.16, y: DECK_Y + 0.42, z: tile.z + 0.52 },
              { count: 1, life: 0.55, size0: 0.055, size1: 0.012, color: 0xffb04a, opacity: 0.9, vel: [0, 0.9, 0], spread: 0.16, lift: 0.5, gravity: -0.3 });
          }
        }
      } else if (st.type === 'grill') {
        const active = st.fuel > 0;
        if (active) {
          st.fuel = Math.max(0, st.fuel - dt);
          let cooking = false;
          for (let i = 0; i < GRILL.slots; i++) {
            const s = st.slots[i];
            if (!s) continue;
            s.t += dt;
            const prev = s.state;
            if (s.state === 0 && s.t >= GRILL.cookTime) { s.state = 1; }
            else if (s.state === 1 && s.t >= GRILL.cookTime + GRILL.burnTime) { s.state = 2; }
            if (s.state === 0) cooking = true;
            if (s.state !== prev) {
              const mesh = st.mesh.userData.foodMeshes[i];
              if (mesh) setFoodMeshState(mesh, s.state);
              if (s.state === 1) { this.audio.play('consume'); this.hooks.toastText('烤架上的食物烤好了', 'grill'); }
            }
          }
          if (cooking) {
            st.smokeT -= dt;
            if (st.smokeT <= 0) {
              st.smokeT = 0.45;
              this.fx.smoke({ x: tile.x + (Math.random() - 0.5) * 0.3, y: DECK_Y + 0.9, z: tile.z + (Math.random() - 0.5) * 0.2 }, 'smoke');
            }
          }
        }
        const u = st.mesh.userData;
        u.ember.visible = active;
        if (u.coal) {
          u.coal.visible = active;
          if (active) u.coalMat.emissiveIntensity = 0.6 + 0.3 * Math.sin(t * 8.6) + 0.16 * Math.sin(t * 21.0);
        }
        if (active) {
          st.sparkT = (st.sparkT || 0) - dt;
          if (st.sparkT <= 0) {
            st.sparkT = 0.16;
            this.fx.emit({ x: tile.x + (Math.random() - 0.5) * 0.4, y: DECK_Y + 0.8, z: tile.z + (Math.random() - 0.5) * 0.24 },
              { count: 1, life: 0.62, size0: 0.06, size1: 0.012, color: 0xffa040, opacity: 0.95, vel: [0, 1.3, 0], spread: 0.26, lift: 0.6, gravity: -0.4 });
          }
        }
      }
    }
  }

  updateFalling(dt) {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t += dt;
      const k = Math.min(1, f.t / 0.85);
      f.group.rotation.z = f.dir * k * 1.35;
      if (k >= 1) {
        const k2 = Math.min(1, (f.t - 0.85) / 0.5);
        f.group.position.y -= dt * 1.6 * k2;
        if (f.t > 1.45) { this.scene.remove(f.group); this.falling.splice(i, 1); }
      }
    }
  }

  getAimHint() {
    if (this.buildMode) {
      const def = BUILDS.find((b) => b.id === this.buildMode);
      if (!this.buildCandidate) return '瞄准木筏上/旁边的位置（绿色幽灵为可放置点）';
      return this.buildCandidate.costOk ? '点击「放置」建造 ' + def.name : `材料不足：${this.costText(def.cost)}`;
    }
    if (this.tool === 'hook') {
      if (this.hook.state === 'flying') return '钩爪飞行中…';
      if (this.hook.state === 'reel') return '正在收回物资…';
      return this.fishing.state === 'idle' ? '对准海面上的漂浮物，点击「抛钩」' : '';
    }
    if (this.tool === 'rod') {
      if (this.fishing.state === 'idle') return '对着海面点击「抛竿」';
      if (this.fishing.state === 'wait') return '等待鱼儿咬钩…';
      if (this.fishing.state === 'bite') return '鱼上钩了！立刻点击「收杆」';
      return '';
    }
    if (this.tool === 'spear') return this.shark && (this.shark.state === 'approach' || this.shark.state === 'bite') ? '鲨鱼正在啃筏！瞄准它点击「突刺」' : '鲨鱼啃筏时靠近它点击「突刺」';
    if (this.tool === 'hammer') return '点击右侧图标选择要建造的设施';
    return '';
  }

  costText(cost) { return Object.keys(cost).map((k) => `${ITEMS[k].name}×${cost[k]}`).join(' '); }

  primaryAction() {
    if (this.state !== 'playing') return;
    if (this.buildMode) { this.tryPlaceBuild(); return; }
    if (this.tool === 'hook') { this.throwHook(); return; }
    if (this.tool === 'rod') {
      if (this.fishing.state === 'idle') this.castRod();
      else if (this.fishing.state === 'bite') this.tryCatchFish();
      else if (this.fishing.state === 'wait' || this.fishing.state === 'cast') { this.cancelFishing(); this.hooks.hudDirty(); }
      else if (this.fishing.state === 'reel') { /* 等待收杆完成 */ }
      return;
    }
    if (this.tool === 'spear') { this.thrustSpear(); return; }
    if (this.tool === 'hammer') {
      // 未选择建筑时打开/切换建造条由 UI 处理
      this.hooks.hudDirty();
    }
  }

  // ------------------------------------------------------------ 摄像机与手持动画
  updateCamera(camera, t, mode) {
    if (mode === 'menu') {
      const a = t * 0.055;
      const r = 11.5;
      camera.position.set(Math.cos(a) * r + 2.5, 4.0 + Math.sin(t * 0.08) * 0.5, Math.sin(a) * r - 4.5);
      camera.lookAt(0.2, 0.9, -1.6);
      camera.fov = 62;
      camera.updateProjectionMatrix();
      // 手持模型隐藏
      for (const k of Object.keys(this.handTools)) this.handTools[k].visible = false;
      return;
    }
    const p = this.player;
    // 震屏偏移
    let sx = 0, sy = 0, sz = 0;
    if (this.shake > 0.001) {
      sx = (Math.random() - 0.5) * this.shake * 0.3;
      sy = (Math.random() - 0.5) * this.shake * 0.3;
      sz = (Math.random() - 0.5) * this.shake * 0.2;
    }
    camera.position.set(p.x + sx, p.feetY + EYE + Math.sin(p.bob * 2) * 0.032 * p.bobAmp + sy, p.z + sz);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(p.pitch, p.yaw, Math.sin(p.bob) * 0.004 * p.bobAmp);
    if (camera.fov !== 68) { camera.fov = 68; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);

    // 手持工具摆动
    const tools = this.handTools;
    for (const k of Object.keys(tools)) tools[k].visible = (k === this.tool && (k !== 'hook' || this.hook.state === 'idle'));
    const bobX = Math.sin(p.bob) * 0.012 * p.bobAmp;
    const bobY = Math.abs(Math.cos(p.bob)) * 0.014 * p.bobAmp;
    let ox = 0, oy = 0, oz = 0, rotX = 0, rotZ = 0;
    if (this.swing > 0) {
      const dur = this.tool === 'hammer' ? 0.35 : 0.34;
      const k = 1 - Math.min(1, this.swing / dur);
      const s = Math.sin(k * Math.PI);
      if (this.tool === 'hook') { oz = -s * 0.22; oy = s * 0.07; }
      else if (this.tool === 'hammer') { rotX = -s * 1.25; oy = s * 0.05; }
      else if (this.tool === 'spear') { oz = -s * 0.5; oy = s * 0.02; }
      else if (this.tool === 'rod') { rotX = -s * 0.42; oz = -s * 0.1; }
    }
    if (this.spear.anim > 0 && this.tool === 'spear') {
      const k = 1 - this.spear.anim / 0.34;
      const s = Math.sin(Math.min(1, k) * Math.PI);
      oz -= s * 0.55; oy += s * 0.03;
    }
    const cur = tools[this.tool];
    if (cur) {
      const base = this.tool === 'rod' ? [0.33, -0.29, -0.46] : this.tool === 'spear' ? [0.34, -0.3, -0.5] : this.tool === 'hammer' ? [0.35, -0.33, -0.52] : [0.35, -0.3, -0.5];
      cur.position.set(base[0] + bobX + ox, base[1] - bobY + oy, base[2] + oz);
      cur.rotation.set(rotX + Math.sin(p.bob * 0.5) * 0.01 * p.bobAmp, (this.tool === 'spear' ? 0.04 : 0) + Math.sin(p.bob) * 0.012 * p.bobAmp, rotZ);
    }
  }

  // ------------------------------------------------------------ 存档
  serialize() {
    return {
      v: 1,
      day: this.day, tod: this.tod, elapsed: this.elapsed,
      player: { x: this.player.x, z: this.player.z, yaw: this.player.yaw, pitch: this.player.pitch },
      vitals: { ...this.vitals },
      inventory: { ...this.inventory },
      tools: { ...this.tools },
      tool: this.tool,
      sharkTimer: this.shark ? this.shark.timer : 40,
      stats: { ...this.stats },
      raft: [...this.tiles.values()].map((t) => ({
        gx: t.gx, gz: t.gz, bites: t.bites, rot: t.rot,
        structure: t.structure ? this.serializeStructure(t.structure) : null,
      })),
      savedAt: Date.now(),
    };
  }

  serializeStructure(st) {
    if (st.type === 'purifier') return { type: 'purifier', fuel: st.fuel, progress: st.progress, waterReady: st.waterReady };
    if (st.type === 'grill') return { type: 'grill', fuel: st.fuel, slots: st.slots.map((s) => (s ? { ...s } : null)) };
    if (st.type === 'net') return { type: 'net', stored: { ...st.stored } };
    return { type: st.type };
  }

  save() {
    if (this.state !== 'playing') return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.serialize())); } catch (e) { /* 存储空间不足时忽略 */ }
  }

  static hasSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      return d && d.v === 1 && Array.isArray(d.raft) && d.raft.length > 0;
    } catch (e) { return false; }
  }

  loadGame() {
    let d;
    try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { d = null; }
    if (!d || d.v !== 1) return false;
    this.clearWorldObjects();
    this.inventory = d.inventory || {};
    this.tools = { rod: !!(d.tools && d.tools.rod), spear: !!(d.tools && d.tools.spear) };
    this.vitals = { health: 100, hunger: 85, thirst: 85, ...(d.vitals || {}) };
    this.day = d.day || 1; this.tod = d.tod ?? 8.5 / 24 * DAY_LENGTH; this.elapsed = d.elapsed || 0;
    this.stats = { pickups: 0, crafted: 0, built: 0, fishCaught: 0, sharksRepelled: 0, treesChopped: 0, ...(d.stats || {}) };
    for (const rt of d.raft) {
      const t = this.addTile(rt.gx, rt.gz, rt.bites || 0, rt.rot || 0);
      if (t && rt.structure) this.placeStructure(t, rt.structure.type, rt.structure);
    }
    const p = d.player || {};
    this.player = { x: p.x ?? 0.4, z: p.z ?? 0.4, feetY: DECK_Y, yaw: p.yaw ?? 0, pitch: p.pitch ?? 0, bob: 0, bobAmp: 0 };
    const sup = this.supportAt(this.player.x, this.player.z);
    this.player.feetY = sup !== null ? sup : DECK_Y;
    if (sup === null) { this.player.x = 0.4; this.player.z = 0.4; }
    this.docked = false; this.islandTimer = 25 + Math.random() * 15; this.islandSpawnedOnce = false;
    this.hook = { state: 'idle', pos: new THREE.Vector3(), vel: new THREE.Vector3(), target: null, t: 0, cooldown: 0 };
    this.fishing = { state: 'idle', t: 0, wait: 0, biteT: 0, target: new THREE.Vector3() };
    this.shake = 0; this.spear = { cooldown: 0, anim: 0 };
    this.spawnTimer = 1.0;
    this.populateInitialDebris();
    this.shark = this.createShark();
    if (typeof d.sharkTimer === 'number') this.shark.timer = Math.max(25, d.sharkTimer);
    this._forceTool(this.tools[this.tool] || this.tool === 'hook' || this.tool === 'hammer' ? this.tool : 'hook');
    this.world.setTime(this.hours());
    this.state = 'playing';
    this.hooks.stateChanged();
    this.hooks.hudDirty();
    return true;
  }

  // ------------------------------------------------------------ 调试 / 自动化测试辅助
  debugState() {
    return {
      state: this.state, tool: this.tool, inventory: { ...this.inventory }, tools: { ...this.tools },
      vitals: { ...this.vitals }, player: { ...this.player }, day: this.day, hours: this.hours(),
      tiles: [...this.tiles.values()].map((t) => ({ gx: t.gx, gz: t.gz, bites: t.bites, structure: t.structure ? t.structure.type : null })),
      debris: this.debrisList.length, island: this.island ? { z: this.island.z, R: this.island.R, docked: this.island.docked } : null,
      docked: this.docked, dockPrompt: this.dockPrompt, prompt: this.prompt, aimHint: this.aimHint,
      hookState: this.hook.state, fishingState: this.fishing.state,
      shark: this.shark ? { state: this.shark.state, hp: this.shark.hp, x: this.shark.pos.x, z: this.shark.pos.z, timer: this.shark.timer } : null,
      buildMode: this.buildMode, buildCandidate: this.buildCandidate, stats: { ...this.stats },
    };
  }
}