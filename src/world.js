// 海洋世界：程序化天空（太阳/月亮/星空/云）、Gerstner 风格水面着色器、昼夜光照、海鸥
import * as THREE from 'three';
import { makeTextures } from './textures.js';

const WAVE_GLSL = /* glsl */`
float waveH(vec2 p, float t) {
  return 0.11 * sin(p.x * 0.38 + p.y * 0.22 + t * 1.05)
       + 0.075 * sin(p.x * 0.17 - p.y * 0.47 + t * 0.85 + 1.3)
       + 0.05 * sin(p.x * 0.71 + p.y * 0.63 + t * 1.7 + 2.1)
       + 0.03 * sin(p.x * 1.3 - p.y * 1.05 + t * 2.4 + 0.6);
}`;

const NOISE_GLSL = /* glsl */`
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise2(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
  return v;
}`;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function C(hex) { return new THREE.Color(hex); }

const PAL = {
  topNight: C('#07142c'), topDay: C('#2b7be4'), topDusk: C('#3c4a96'),
  horNight: C('#0e2545'), horDay: C('#c3eaff'), horDusk: C('#ff9d62'),
  sunDay: C('#fff3d4'), sunLow: C('#ff8a3c'), moon: C('#9fb9ff'),
  deepNight: C('#051a31'), deepDay: C('#0a4d86'),
  shallowNight: C('#0a2c4a'), shallowDay: C('#19b9c9'),
  foamNight: C('#5f86a8'), foamDay: C('#f2fdff'),
  cloudNight: C('#263a5c'), cloudDay: C('#ffffff'), cloudDusk: C('#ffc9a3'),
  shadowNight: C('#142033'), shadowDay: C('#8fb6d6'), shadowDusk: C('#a8728a'),
  hemiSkyNight: C('#2b4470'), hemiSkyDay: C('#cfeaff'),
  hemiGroundNight: C('#0a1828'), hemiGroundDay: C('#2b7a90'),
  fogNight: C('#0b1e38'),
};

export function createWorld(scene, renderer, quality) {
  const T = makeTextures();

  // ---------------- 天空穹顶 ----------------
  const skyUniforms = {
    uSunDir: { value: new THREE.Vector3(0.3, 0.8, -0.5) },
    uMoonDir: { value: new THREE.Vector3(-0.3, -0.8, 0.5) },
    uTopColor: { value: new THREE.Color('#2b7be4') },
    uHorColor: { value: new THREE.Color('#c3eaff') },
    uSunColor: { value: new THREE.Color('#fff3d4') },
    uMoonColor: { value: new THREE.Color('#9fb9ff') },
    uCloudLit: { value: new THREE.Color('#ffffff') },
    uCloudShadow: { value: new THREE.Color('#8fb6d6') },
    uCloudCover: { value: 0.46 },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uSunVisible: { value: 1 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir, uMoonDir, uTopColor, uHorColor, uSunColor, uMoonColor, uCloudLit, uCloudShadow;
      uniform float uCloudCover, uTime, uNight, uSunVisible;
      varying vec3 vDir;
      ${NOISE_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorColor, uTopColor, pow(up, 0.48));
        // 地平线下方
        col = mix(col, uHorColor * 0.5, clamp(-d.y * 5.0, 0.0, 1.0));
        // 太阳
        float sd = max(dot(d, uSunDir), 0.0);
        float sunVis = smoothstep(-0.14, 0.02, uSunDir.y) * uSunVisible;
        col += uSunColor * (pow(sd, 1500.0) * 14.0 + pow(sd, 90.0) * 0.6 + pow(sd, 8.0) * 0.16) * sunVis;
        // 月亮
        float md = max(dot(d, uMoonDir), 0.0);
        col += uMoonColor * (smoothstep(0.99955, 0.99985, md) * 3.2 + pow(md, 160.0) * 0.3) * uNight;
        // 星空
        if (uNight > 0.02 && d.y > 0.0) {
          vec2 sp = vec2(atan(d.z, d.x) * 3.0, d.y * 6.0) * 36.0;
          vec2 cell = floor(sp);
          vec2 fr = fract(sp) - 0.5;
          float h = hash21(cell);
          float star = step(0.90, h) * smoothstep(0.22, 0.0, length(fr + (vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5) * 0.5));
          float tw = 0.55 + 0.45 * sin(uTime * 2.2 + h * 90.0);
          col += vec3(0.85, 0.92, 1.0) * star * tw * uNight * smoothstep(0.02, 0.3, d.y) * 1.1;
        }
        // 程序化流云
        if (d.y > 0.005) {
          vec2 uv = d.xz / (d.y + 0.22) * 0.62 + vec2(uTime * 0.011, uTime * 0.004);
          float f = fbm(uv + fbm(uv * 1.7 + 3.0) * 0.35);
          float cover = smoothstep(1.02 - uCloudCover, 1.26 - uCloudCover, f);
          cover *= smoothstep(0.012, 0.16, d.y);
          float lit = smoothstep(0.42, 0.92, f) * 0.75 + 0.25 * max(dot(d, uSunDir) * 0.5 + 0.5, 0.0);
          vec3 ccol = mix(uCloudShadow, uCloudLit, clamp(lit, 0.0, 1.0));
          ccol += uSunColor * pow(max(dot(d, uSunDir), 0.0), 5.0) * 0.35 * sunVis;
          col = mix(col, ccol, cover * 0.94);
        }
        // 地平线柔光
        col = mix(col, uHorColor, exp(-abs(d.y) * 12.0) * 0.55);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // ---------------- 水面 ----------------
  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.3, 0.8, -0.5) },
    uSunColor: { value: new THREE.Color('#fff3d4') },
    uTopColor: { value: new THREE.Color('#2b7be4') },
    uHorColor: { value: new THREE.Color('#c3eaff') },
    uDeep: { value: new THREE.Color('#0a4d86') },
    uShallow: { value: new THREE.Color('#19b9c9') },
    uFoam: { value: new THREE.Color('#f2fdff') },
    uFogColor: { value: new THREE.Color('#c3eaff') },
    uFogDensity: { value: 0.000075 },
    uSunSpec: { value: 1 },
    uIsland: { value: new THREE.Vector4(0, 0, 10, 0) },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec3 vWorld; varying float vH; varying vec3 vN;
      ${WAVE_GLSL}
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = waveH(wp.xz, uTime);
        wp.y += h;
        float e = 0.45;
        float hx = waveH(wp.xz + vec2(e, 0.0), uTime);
        float hz = waveH(wp.xz + vec2(0.0, e), uTime);
        vN = normalize(vec3(-(hx - h) / e, 1.0, -(hz - h) / e));
        vWorld = wp.xyz; vH = h;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uFogDensity, uSunSpec;
      uniform vec3 uSunDir, uSunColor, uTopColor, uHorColor, uDeep, uShallow, uFoam, uFogColor;
      uniform vec4 uIsland;
      varying vec3 vWorld; varying float vH; varying vec3 vN;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vWorld.xz;
        float t = uTime;
        // 细碎涟漪法线（仅片元，提升近景质感）
        float dx = 0.050 * cos(p.x * 2.1 + p.y * 1.3 + t * 2.6)
                 + 0.028 * cos(p.x * 4.3 - p.y * 2.2 + t * 3.4)
                 + 0.036 * cos(p.x * 0.9 + p.y * 3.1 + t * 1.9);
        float dz = 0.050 * cos(p.y * 2.4 + p.x * 1.1 + t * 2.3)
                 + 0.028 * cos(p.y * 4.6 - p.x * 2.0 + t * 3.1)
                 + 0.036 * cos(p.y * 0.8 + p.x * 3.3 + t * 2.1);
        vec3 N = normalize(vN + vec3(-dx, 0.0, -dz));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = max(dot(N, V), 0.0);
        float fres = 0.025 + 0.975 * pow(1.0 - ndv, 5.0);
        vec3 R = reflect(-V, N);
        vec3 skyRef = mix(uHorColor, uTopColor, pow(clamp(R.y, 0.0, 1.0), 0.5));
        float shallowMix = smoothstep(-0.04, 0.22, vH) * 0.42 + 0.12;
        vec3 body = mix(uDeep, uShallow, shallowMix);
        body += uShallow * 0.30 * smoothstep(0.04, 0.24, vH);
        vec3 col = mix(body, skyRef, clamp(fres * 0.86, 0.0, 1.0));
        // 太阳高光
        vec3 H = normalize(uSunDir + V);
        float ndh = max(dot(N, H), 0.0);
        col += uSunColor * (pow(ndh, 520.0) * 4.2 + pow(ndh, 70.0) * 0.26) * uSunSpec;
        // 波峰白沫
        float crestNoise = noise2(p * 1.6 + vec2(t * 0.5, -t * 0.35));
        float crest = smoothstep(0.165, 0.245, vH + (dx + dz) * 0.22 + crestNoise * 0.025);
        col = mix(col, uFoam, crest * 0.58);
        // 小岛岸边浪花
        if (uIsland.w > 0.5) {
          float d = length(p - uIsland.xy);
          float band = smoothstep(uIsland.z - 0.6, uIsland.z + 0.2, d) * (1.0 - smoothstep(uIsland.z + 0.2, uIsland.z + 1.7, d));
          float pulse = 0.55 + 0.45 * sin(t * 1.9 + d * 1.5 + crestNoise * 5.0);
          col = mix(col, uFoam, band * pulse * 0.62);
        }
        // 距离雾
        float dist = length(cameraPosition - vWorld);
        float ff = 1.0 - exp(-dist * dist * uFogDensity);
        col = mix(col, uFogColor, clamp(ff, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const waterSeg = quality === 'low' ? 90 : 150;
  const waterGeo = new THREE.PlaneGeometry(340, 340, waterSeg, waterSeg);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.frustumCulled = false;
  scene.add(water);

  // ---------------- 灯光 ----------------
  const hemi = new THREE.HemisphereLight(0xcfeaff, 0x2b7a90, 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3d4, 2.6);
  sun.castShadow = true;
  const smSize = quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(smSize, smSize);
  sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 130;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.target.position.set(0, 0, -3);
  scene.add(sun); scene.add(sun.target);

  scene.fog = new THREE.FogExp2(0xc3eaff, 0.0082);

  // ---------------- 海鸥（氛围） ----------------
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const birdMatG = new THREE.MeshBasicMaterial({ color: 0xc8d4e0, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), birdMat);
    body.scale.set(0.8, 0.7, 2.2);
    g.add(body);
    const wingGeo = new THREE.PlaneGeometry(0.9, 0.28);
    wingGeo.translate(0.45, 0, 0);
    wingGeo.rotateX(-Math.PI / 2);
    const wl = new THREE.Mesh(wingGeo, birdMat);
    const wr = new THREE.Mesh(wingGeo, birdMat);
    wr.rotation.y = Math.PI;
    g.add(wl, wr);
    g.userData = {
      wl, wr,
      cx: (Math.random() - 0.5) * 30, cz: (Math.random() - 0.5) * 40 - 10,
      radius: 8 + Math.random() * 16, speed: 0.12 + Math.random() * 0.1,
      phase: Math.random() * 6.28, height: 11 + Math.random() * 9, flap: 6 + Math.random() * 3,
    };
    g.scale.setScalar(1.1 + Math.random() * 0.5);
    scene.add(g);
    birds.push(g);
  }

  let state = { elev: 1, day: 1, night: 0, dusk: 0, sunDir: new THREE.Vector3(0, 1, 0) };
  const tmpC1 = new THREE.Color(), tmpC2 = new THREE.Color();

  function setTime(hours) {
    const a = ((hours - 6) / 24) * Math.PI * 2;
    const sunDir = new THREE.Vector3(Math.cos(a) * 0.62, Math.sin(a), -0.55 - Math.cos(a) * 0.18).normalize();
    const elev = sunDir.y;
    const day = smooth(-0.12, 0.22, elev);
    const dusk = Math.pow(clamp01(1 - Math.abs(elev) / 0.44), 1.3) * smooth(-0.32, -0.06, elev);
    const night = 1 - day;
    const moonDir = sunDir.clone().multiplyScalar(-1);

    // 颜色
    const top = tmpC1.copy(PAL.topNight).lerp(PAL.topDay, day).lerp(PAL.topDusk, dusk * 0.62).clone();
    const hor = tmpC2.copy(PAL.horNight).lerp(PAL.horDay, day).lerp(PAL.horDusk, dusk * 0.95).clone();
    const deep = new THREE.Color().copy(PAL.deepNight).lerp(PAL.deepDay, day);
    const shallow = new THREE.Color().copy(PAL.shallowNight).lerp(PAL.shallowDay, day);
    shallow.lerp(new THREE.Color('#3d8f96'), dusk * 0.3);
    const foam = new THREE.Color().copy(PAL.foamNight).lerp(PAL.foamDay, day);
    const sunCol = new THREE.Color().copy(PAL.sunLow).lerp(PAL.sunDay, smooth(0.05, 0.46, elev));
    const cloudLit = new THREE.Color().copy(PAL.cloudNight).lerp(PAL.cloudDay, day).lerp(PAL.cloudDusk, dusk * 0.55);
    const cloudShadow = new THREE.Color().copy(PAL.shadowNight).lerp(PAL.shadowDay, day).lerp(PAL.shadowDusk, dusk * 0.5);

    // 天空 uniforms
    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uMoonDir.value.copy(moonDir);
    skyUniforms.uTopColor.value.copy(top);
    skyUniforms.uHorColor.value.copy(hor);
    skyUniforms.uSunColor.value.copy(sunCol);
    skyUniforms.uCloudLit.value.copy(cloudLit);
    skyUniforms.uCloudShadow.value.copy(cloudShadow);
    skyUniforms.uNight.value = night;
    skyUniforms.uSunVisible.value = 1;

    // 水面 uniforms
    waterUniforms.uSunDir.value.copy(sunDir);
    waterUniforms.uSunColor.value.copy(sunCol);
    waterUniforms.uTopColor.value.copy(top);
    waterUniforms.uHorColor.value.copy(hor);
    waterUniforms.uDeep.value.copy(deep);
    waterUniforms.uShallow.value.copy(shallow);
    waterUniforms.uFoam.value.copy(foam);
    waterUniforms.uFogColor.value.copy(hor);
    waterUniforms.uSunSpec.value = smooth(-0.06, 0.12, elev);

    // 灯光：夜里切换到月光方向
    if (elev > -0.03) {
      sun.position.copy(sunDir).multiplyScalar(70);
      sun.color.copy(sunCol);
      sun.intensity = 2.7 * Math.pow(smooth(-0.03, 0.3, elev), 0.75);
    } else {
      sun.position.copy(moonDir).multiplyScalar(70);
      sun.color.copy(PAL.moon);
      sun.intensity = 0.42 * night;
    }
    hemi.color.copy(new THREE.Color().copy(PAL.hemiSkyNight).lerp(PAL.hemiSkyDay, day));
    hemi.groundColor.copy(new THREE.Color().copy(PAL.hemiGroundNight).lerp(PAL.hemiGroundDay, day));
    hemi.intensity = 0.62 + day * 0.72;
    scene.fog.color.copy(hor);
    renderer.toneMappingExposure = 0.94 + day * 0.14;

    state = { elev, day, night, dusk, sunDir, hours };
    return state;
  }

  function update(dt, t, camera) {
    skyUniforms.uTime.value = t;
    waterUniforms.uTime.value = t;
    sky.position.copy(camera.position);
    water.position.set(Math.round(camera.position.x / 8) * 8, 0, Math.round(camera.position.z / 8) * 8);
    for (const b of birds) {
      const u = b.userData;
      const ang = u.phase + t * u.speed;
      const x = u.cx + Math.cos(ang) * u.radius;
      const z = u.cz + Math.sin(ang) * u.radius;
      b.position.set(x, u.height + Math.sin(t * 0.5 + u.phase) * 1.2, z);
      b.rotation.y = -ang - Math.PI / 2 + Math.PI;
      const fl = Math.sin(t * u.flap + u.phase) * 0.55;
      u.wl.rotation.z = fl;
      u.wr.rotation.z = -fl;
    }
  }

  function setShore(x, z, radius, enabled) {
    waterUniforms.uIsland.value.set(x, z, radius, enabled ? 1 : 0);
  }

  return { sky, water, hemi, sun, textures: T, setTime, update, setShore, state, uniforms: { sky: skyUniforms, water: waterUniforms } };
}
