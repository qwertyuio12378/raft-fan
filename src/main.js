// 入口：渲染器、世界、游戏、UI、主循环、画质与生命周期
import * as THREE from 'three';
import { Game } from './game.js';
import { createWorld } from './world.js';
import { createMaterials, createTileGeometries, makeHandTools } from './models.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { UI } from './ui.js';
import { DAY_LENGTH, VERSION } from './config.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('gl');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.06, 700);
scene.add(camera);

// 画质
let quality = 'high';
try { quality = localStorage.getItem('raft_fan_quality') || (params.get('q') || 'high'); } catch (e) { quality = params.get('q') || 'high'; }
if (!['high', 'medium', 'low'].includes(quality)) quality = 'high';

const world = createWorld(scene, renderer, quality);
const T = world.textures;
const M = createMaterials(T);
const geos = createTileGeometries(M);
const handTools = makeHandTools(M, T);
for (const k of Object.keys(handTools)) camera.add(handTools[k]);
const fx = createFx(scene, T);
const audio = createAudio();
try { if (localStorage.getItem('raft_fan_muted') === '1') audio.setMuted(true); } catch (e) { /* ignore */ }

let baseRatio = 1;
let renderScale = 1;
let adaptive = !params.has('fixedres');
let ui = null;

const hooks = {
  toast: (item, n) => ui && ui.toast(item, n),
  toastUse: (item, f) => ui && ui.toastUse(item, f),
  toastText: (text, ic) => ui && ui.toastText(text, ic),
  openCraft: () => ui && ui.openCraft(),
  openStructure: (st) => ui && ui.openStructure(st),
  onStructureGone: (st) => ui && ui.onStructureGone(st),
  hudDirty: () => { },
  stateChanged: () => syncState(),
};

const game = new Game({ scene, camera, renderer, world, M, T, fx, audio, geos, handTools, hooks });

function applyQuality(q, silent = false) {
  if (!['high', 'medium', 'low'].includes(q)) q = 'high';
  quality = q;
  try { localStorage.setItem('raft_fan_quality', q); } catch (e) { /* ignore */ }
  const dpr = window.devicePixelRatio || 1;
  if (q === 'high') baseRatio = Math.min(dpr, 2);
  else if (q === 'medium') baseRatio = Math.min(dpr, 1.5);
  else baseRatio = Math.min(dpr, 1);
  renderScale = 1;
  const size = q === 'high' ? 2048 : 1024;
  if (world.sun.shadow.mapSize.x !== size) {
    world.sun.shadow.mapSize.set(size, size);
    if (world.sun.shadow.map) { world.sun.shadow.map.dispose(); world.sun.shadow.map = null; }
  }
  game.debrisBudget = q === 'low' ? 14 : 20;
  resize();
  if (ui) { ui.syncQuality(q); if (!silent) { ui.lastHud = {}; } }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.max(0.6, baseRatio * renderScale));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// 场景切换
function enterMenuScene() {
  game.clearWorldObjects();
  game.day = 1;
  game.tod = 10.2 / 24 * DAY_LENGTH;
  game.elapsed = 0;
  game.docked = false;
  game.island = null;
  game.vitals = { health: 100, hunger: 86, thirst: 86 };
  game.inventory = { plank: 3, palm_leaf: 3, plastic: 1 };
  game.tools = { rod: false, spear: false };
  game.buildMode = null; game.buildCandidate = null;
  game.prompt = null; game.dockPrompt = null; game.aimHint = '';
  game.createRaftBase();
  game.populateInitialDebris();
  game.shark = game.createShark();
  game.shark.timer = 1e9;
  game.tool = 'hook';
  game._forceTool('hook');
  game.world.setShore(0, 0, 10, false);
  game.world.setTime(game.hours());
  game.state = 'menu';
}

function onNewGame() {
  game.newGame();
  if (ui) { ui.showGame(); ui.lastHud = {}; }
}
function onContinue() {
  const ok = game.loadGame();
  if (!ok) { onNewGame(); return; }
  if (ui) { ui.showGame(); ui.lastHud = {}; }
}
function onPause() {
  if (game.state !== 'playing') return;
  game.save();
  game.state = 'paused';
  game.moveInput.x = 0; game.moveInput.y = 0;
  if (ui) ui.showPause();
}
function onResume() {
  if (game.state !== 'paused') return;
  game.state = 'playing';
  if (ui) { ui.hidePause(); ui.lastHud = {}; }
  audio.init();
}
function onMenu() {
  if (game.state === 'playing' || game.state === 'paused') game.save();
  enterMenuScene();
  if (ui) ui.showMenu();
}
function syncState() {
  if (!ui) return;
  if (game.state === 'dead') ui.showDeath();
}
function onSaveCleared() {
  if (ui) ui.showMenu();
}

ui = new UI(game, {
  audio,
  getQuality: () => quality,
  hasSave: () => Game.hasSave(),
  onPause, onResume, onMenu, onNewGame, onContinue,
  onQuality: (q) => applyQuality(q),
  onSaveCleared,
  onModalClosed: () => { },
});

// 初始化：先进入主菜单场景
enterMenuScene();
ui.showMenu();
applyQuality(quality, true);
resize();

// 主循环
let last = performance.now();
let perfAcc = 0, perfFrames = 0, perfCooldown = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(dt, 0.05);
  game.update(dt);
  world.update(dt, game.time, camera);
  ui.frame();
  if (window.__RAFT && window.__RAFT.freeCam) {
    const f = window.__RAFT.freeCam;
    camera.position.set(f[0], f[1], f[2]); camera.lookAt(f[3], f[4], f[5]);
    camera.fov = f[6] || 60; camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);

  // 自适应内部分辨率（仅游戏进行中，FPS 过低时逐级降低像素比）
  if (adaptive && game.state === 'playing') {
    perfAcc += dt; perfFrames++; perfCooldown -= dt;
    if (perfFrames >= 75) {
      const avg = perfAcc / perfFrames;
      perfAcc = 0; perfFrames = 0;
      if (perfCooldown <= 0) {
        if (avg > 1 / 28 && renderScale > 0.62) {
          renderScale = Math.max(0.62, renderScale - 0.1);
          resize();
          perfCooldown = 1.2;
        } else if (avg < 1 / 52 && renderScale < 1) {
          renderScale = Math.min(1, renderScale + 0.05);
          resize();
          perfCooldown = 2.5;
        }
      }
    }
  }
}

let started = false;
function start() {
  if (started) return;
  started = true;
  last = performance.now();
  requestAnimationFrame(loop);
  setTimeout(() => { ui.hideBoot(); }, 180);
}
start();

// 生命周期
window.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'playing') onPause(); });
window.addEventListener('pagehide', () => { if (game.state === 'playing') game.save(); });
window.addEventListener('blur', () => { if (document.pointerLockElement) document.exitPointerLock(); });

// Android 原生返回键
window.__nativeBack = function () {
  if (ui.modalOpen) { ui.closeModal(); return 'handled'; }
  if (game.state === 'playing') { onPause(); return 'handled'; }
  if (game.state === 'paused') { onResume(); return 'handled'; }
  return 'exit';
};

// 调试 / 自动化测试接口
window.__RAFT = {
  game, ui, renderer, scene, camera, world, applyQuality, enterMenuScene, onNewGame, onContinue, onPause, onResume, onMenu,
  ready: true, version: VERSION,
  aimAt(x, y, z) {
    const p = game.player;
    const ex = p.x, ey = p.feetY + 1.62, ez = p.z;
    const dx = x - ex, dy = y - ey, dz = z - ez;
    const len = Math.hypot(dx, dy, dz) || 1;
    p.pitch = Math.asin(Math.max(-1, Math.min(1, dy / len)));
    p.yaw = Math.atan2(-dx, -dz);
  },
};