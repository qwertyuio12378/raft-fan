// 入口：渲染器、世界、游戏、UI、主循环、画质与生命周期
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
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

// 环境反射：把程序化天空/海面烘焙成等距柱状贴图再转 PMREM，金属与湿润表面获得真实天光反射
(function setupEnvironment() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#1f5cc4'); g.addColorStop(0.3, '#5b9de0'); g.addColorStop(0.48, '#cfe6f8');
  g.addColorStop(0.515, '#8dbfd9'); g.addColorStop(0.62, '#1f5d97'); g.addColorStop(0.8, '#0b3a6b'); g.addColorStop(1.0, '#06244a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  const rg = ctx.createRadialGradient(350, 76, 0, 350, 76, 80);
  rg.addColorStop(0, 'rgba(255,253,240,1)'); rg.addColorStop(0.1, 'rgba(255,245,210,0.92)'); rg.addColorStop(1, 'rgba(255,240,205,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(tex);
  scene.environment = rt.texture;
  tex.dispose();
  pmrem.dispose();
})();

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.06, 700);
scene.add(camera);

// ---------------- 后期处理：HDR 泛光 + ACES 输出 + 电影调色（暗角/冷暖分离） ----------------
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.34 },
    uSat: { value: 1.09 },
    uContrast: { value: 1.045 },
    uSharp: { value: 0.4 },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uVignette, uSat, uContrast, uSharp;
    uniform vec2 uTexel;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // 8 邻域反锐化掩模：抵消泛光/升采样造成的发糊，提升木纹与海面细节锐度
      if (uSharp > 0.001) {
        vec2 tx = uTexel;
        vec3 b = texture2D(tDiffuse, vUv + vec2(tx.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(tx.x, 0.0)).rgb
               + texture2D(tDiffuse, vUv + vec2(0.0, tx.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, tx.y)).rgb
               + texture2D(tDiffuse, vUv + tx).rgb + texture2D(tDiffuse, vUv - tx).rgb
               + texture2D(tDiffuse, vUv + vec2(tx.x, -tx.y)).rgb + texture2D(tDiffuse, vUv + vec2(-tx.x, tx.y)).rgb;
        c = clamp(c + (c - b * 0.125) * uSharp, 0.0, 1.0);
      }
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // 饱和度
      c = mix(vec3(l), c, uSat);
      // 对比度（以中灰为轴）
      c = (c - 0.5) * uContrast + 0.5;
      // 冷暗部 / 暖高光
      float sh = 1.0 - smoothstep(0.0, 0.48, l);
      float hi = smoothstep(0.52, 1.0, l);
      c += vec3(-0.008, 0.004, 0.016) * sh;
      c += vec3(0.016, 0.005, -0.012) * hi;
      // 暗角
      vec2 q = vUv - 0.5;
      float v = smoothstep(0.86, 0.26, length(q * vec2(1.0, 1.22)));
      c *= mix(1.0 - uVignette, 1.0, v);
      // 细微抖动消除渐变色带
      float dth = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      c += dth * (1.5 / 255.0);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};
// 后期管线使用 4x MSAA 的半浮点渲染目标（WebGL2），消除泛光/调色后处理的锯齿
const msaaRT = new THREE.WebGLRenderTarget(window.innerWidth || 1280, window.innerHeight || 720, {
  type: THREE.HalfFloatType,
  samples: renderer.capabilities.isWebGL2 ? 4 : 0,
});
const composer = new EffectComposer(renderer, msaaRT);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.3, 0.55, 0.87);
composer.addPass(bloomPass);
const outputPass = new OutputPass();
composer.addPass(outputPass);
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);
let useComposer = true;
const noPost = params.has('nopost');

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
  useComposer = q !== 'low' && !noPost;
  if (q === 'high') {
    bloomPass.strength = 0.22; bloomPass.radius = 0.46; bloomPass.threshold = 0.92;
    gradePass.uniforms.uSat.value = 1.06; gradePass.uniforms.uContrast.value = 1.1; gradePass.uniforms.uVignette.value = 0.24;
    gradePass.uniforms.uSharp.value = 0.5;
  } else if (q === 'medium') {
    bloomPass.strength = 0.15; bloomPass.radius = 0.4; bloomPass.threshold = 0.93;
    gradePass.uniforms.uSat.value = 1.04; gradePass.uniforms.uContrast.value = 1.08; gradePass.uniforms.uVignette.value = 0.22;
    gradePass.uniforms.uSharp.value = 0.36;
  } else {
    gradePass.uniforms.uSharp.value = 0;
  }
  resize();
  if (ui) { ui.syncQuality(q); if (!silent) { ui.lastHud = {}; } }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const pr = Math.max(0.78, baseRatio * renderScale);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  gradePass.uniforms.uTexel.value.set(1 / Math.max(1, w * pr), 1 / Math.max(1, h * pr));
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
  if (useComposer && !noPost) composer.render(); else renderer.render(scene, camera);

  // 自适应内部分辨率（仅游戏进行中，FPS 过低时逐级降低像素比）
  if (adaptive && game.state === 'playing') {
    perfAcc += dt; perfFrames++; perfCooldown -= dt;
    if (perfFrames >= 75) {
      const avg = perfAcc / perfFrames;
      perfAcc = 0; perfFrames = 0;
      if (perfCooldown <= 0) {
        if (avg > 1 / 24 && renderScale > 0.76) {
          renderScale = Math.max(0.76, renderScale - 0.08);
          resize();
          perfCooldown = 1.2;
        } else if (avg < 1 / 48 && renderScale < 1) {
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
  game, ui, renderer, scene, camera, world, composer, bloomPass, gradePass, applyQuality, enterMenuScene, onNewGame, onContinue, onPause, onResume, onMenu,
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