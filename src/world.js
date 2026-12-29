// 海洋世界：程序化天空（太阳/月亮/银河/流星/双层云）、高细节海面着色器、昼夜光照、海鸥
import * as THREE from 'three';
import { makeTextures, setMaxAniso } from './textures.js';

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
}
float fbm3(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise2(p); p = p * 2.07 + vec2(5.3, 11.1); a *= 0.5; }
  return v;
}`;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function C(hex) { return new THREE.Color(hex); }

const PAL = {
  topNight: C('#050f26'), topDay: C('#0f52c4'), topDusk: C('#34408e'),
  horNight: C('#0c2244'), horDay: C('#8ec5e8'), horDusk: C('#ff8f52'),
  duskPink: C('#ff7b90'),
  sunDay: C('#fff3d4'), sunLow: C('#ff8838'), moon: C('#a7c0ff'),
  deepNight: C('#04182e'), deepDay: C('#073c70'),
  shallowNight: C('#0a2c4a'), shallowDay: C('#15a1bd'),
  foamNight: C('#5f86a8'), foamDay: C('#ecf7f9'),
  cloudNight: C('#263a5c'), cloudDay: C('#ffffff'), cloudDusk: C('#ffc49b'),
  shadowNight: C('#142033'), shadowDay: C('#86b2da'), shadowDusk: C('#9e6a8e'),
  hemiSkyNight: C('#2b4470'), hemiSkyDay: C('#cfeaff'),
  hemiGroundNight: C('#0a1828'), hemiGroundDay: C('#1f6278'),
};

export function createWorld(scene, renderer, quality) {
  setMaxAniso(renderer.capabilities.getMaxAnisotropy());
  const T = makeTextures();

  // ---------------- 天空穹顶 ----------------
  const skyUniforms = {
    uSunDir: { value: new THREE.Vector3(0.3, 0.8, -0.5) },
    uMoonDir: { value: new THREE.Vector3(-0.3, -0.8, 0.5) },
    uTopColor: { value: new THREE.Color('#0f52c4') },
    uHorColor: { value: new THREE.Color('#8ec5e8') },
    uDuskColor: { value: new THREE.Color('#ff7b90') },
    uSunColor: { value: new THREE.Color('#fff3d4') },
    uMoonColor: { value: new THREE.Color('#a7c0ff') },
    uCloudLit: { value: new THREE.Color('#ffffff') },
    uCloudShadow: { value: new THREE.Color('#86b2da') },
    uCloudCover: { value: 0.44 },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uDusk: { value: 0 },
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
      uniform vec3 uSunDir, uMoonDir, uTopColor, uHorColor, uDuskColor, uSunColor, uMoonColor, uCloudLit, uCloudShadow;
      uniform float uCloudCover, uTime, uNight, uDusk, uSunVisible;
      varying vec3 vDir;
      ${NOISE_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorColor, uTopColor, pow(up, 0.45));
        col *= mix(1.0, 0.86, smoothstep(0.3, 1.0, up));
        // 地平线下方
        col = mix(col, uHorColor * 0.42, clamp(-d.y * 5.0, 0.0, 1.0));

        vec3 sunAz = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + vec3(1e-5));
        vec3 flatD = normalize(vec3(d.x, 0.0, d.z) + vec3(1e-5));
        float az = max(dot(flatD, sunAz), 0.0);

        // 朝日侧暖色地平线带 + 背日侧粉紫带（黄昏）
        col += uSunColor * pow(az, 2.6) * exp(-abs(d.y) * 6.0) * 0.2 * (0.3 + 0.7 * uDusk + 0.3 * (1.0 - uNight) * smoothstep(0.02, 0.25, uSunDir.y));
        col = mix(col, uDuskColor, uDusk * pow(1.0 - az, 1.4) * exp(-abs(d.y - 0.08) * 8.0) * 0.62);

        // 太阳（HDR 圆盘，供泛光拾取）
        float sd = max(dot(d, uSunDir), 0.0);
        float sunVis = smoothstep(-0.14, 0.02, uSunDir.y) * uSunVisible;
        col += uSunColor * (pow(sd, 2600.0) * 24.0 + pow(sd, 360.0) * 1.4 + pow(sd, 70.0) * 0.24 + pow(sd, 10.0) * 0.06) * sunVis;

        // 月亮
        float md = max(dot(d, uMoonDir), 0.0);
        col += uMoonColor * (smoothstep(0.99955, 0.99986, md) * 3.4 + pow(md, 90.0) * 0.5 + pow(md, 12.0) * 0.14) * uNight;

        // 星空 + 银河 + 流星
        if (uNight > 0.02 && d.y > 0.0) {
          // 三层星点
          for (int layer = 0; layer < 3; layer++) {
            float sc = layer == 0 ? 36.0 : layer == 1 ? 62.0 : 96.0;
            float th = layer == 0 ? 0.90 : layer == 1 ? 0.885 : 0.87;
            vec2 sp = vec2(atan(d.z, d.x) * 3.0, d.y * 6.0) * sc;
            vec2 cell = floor(sp);
            vec2 fr = fract(sp) - 0.5;
            float h = hash21(cell + float(layer) * 17.0);
            vec2 off = (vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5) * 0.55;
            float star = step(th, h) * smoothstep(0.2, 0.0, length(fr - off));
            float tw = 0.55 + 0.45 * sin(uTime * (1.6 + h * 3.0) + h * 90.0);
            float br = (layer == 0 ? 1.4 : layer == 1 ? 0.75 : 0.45);
            vec3 scol = mix(vec3(0.8, 0.88, 1.0), vec3(1.0, 0.92, 0.82), hash21(cell + 29.0));
            col += scol * star * tw * uNight * smoothstep(0.015, 0.28, d.y) * br;
          }
          // 银河带
          vec3 mwA = normalize(vec3(0.55, 0.42, -0.72));
          float mb = abs(dot(d, mwA));
          float mwNoise = fbm(d.xz * 7.0 / (0.4 + d.y) + 3.0);
          float mwBand = smoothstep(0.36, 0.02, mb) * smoothstep(0.35, 0.9, mwNoise);
          float mwDust = fbm(d.xz * 15.0 / (0.5 + d.y));
          col += vec3(0.42, 0.52, 0.95) * mwBand * (0.35 + 0.4 * mwDust) * uNight * smoothstep(0.05, 0.35, d.y) * 0.95;
          // 流星
          float ph = fract(uTime * 0.085);
          float sid = floor(uTime * 0.085);
          float sa = hash21(vec2(sid, 1.7)) * 6.2831;
          float se = 0.25 + hash21(vec2(sid, 9.3)) * 0.6;
          vec3 d0 = normalize(vec3(cos(sa) * cos(se), sin(se), sin(sa) * cos(se)));
          vec3 d1 = normalize(cross(d0, vec3(0.0, 1.0, 0.0)));
          float prog = (ph - 0.35) / 0.22;
          if (prog > 0.0 && prog < 1.0) {
            float seg = 0.0;
            for (int k = 0; k < 5; k++) {
              vec3 sp2 = normalize(d0 + d1 * (prog * 0.22 - float(k) * 0.012));
              seg += smoothstep(0.006, 0.0, acos(clamp(dot(d, sp2), -1.0, 1.0))) * (1.0 - float(k) * 0.16);
            }
            col += vec3(0.9, 0.95, 1.0) * seg * sin(prog * 3.1416) * uNight * 2.2;
          }
        }

        // 云层（积云 + 高层卷云）
        if (d.y > 0.004) {
          vec2 uv = d.xz / (d.y + 0.22) * 0.62 + vec2(uTime * 0.011, uTime * 0.004);
          // 卷云（细长拉伸）
          vec2 cuv = vec2(uv.x * 0.55, uv.y * 2.4) * 1.15 + vec2(uTime * 0.004, 0.0);
          float cf = fbm3(cuv + fbm3(cuv * 1.6 + 7.0) * 0.4);
          float cirrus = smoothstep(0.6, 0.88, cf) * 0.2 * smoothstep(0.03, 0.22, d.y);
          vec3 ccol2 = mix(uCloudShadow, uCloudLit, 0.72);
          col = mix(col, ccol2, cirrus * (0.5 + 0.5 * (1.0 - uNight)));

          // 积云
          float cdet = (fbm3(uv * 5.0 + 11.0) - 0.5) * 0.12;
          float f = fbm(uv + fbm3(uv * 1.7 + 3.0) * 0.35) + cdet;
          float cover = smoothstep(1.07 - uCloudCover, 1.21 - uCloudCover, f);
          cover *= smoothstep(0.012, 0.16, d.y);
          // 朝太阳方向偏移取样 → 判断受光面
          vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + vec3(1e-5));
          vec2 sunOff = sunFlat.xz * 0.16;
          float fSun = fbm(uv + sunOff + fbm3(uv * 1.7 + 3.0) * 0.35) + cdet;
          float selfLit = clamp(0.55 + (f - fSun) * 3.4, 0.0, 1.0);
          float lit = clamp(smoothstep(0.45, 0.95, f) * 0.45 + selfLit * 0.42 + 0.24 * max(dot(d, uSunDir) * 0.5 + 0.5, 0.0), 0.0, 1.0);
          vec3 ccol = mix(uCloudShadow, uCloudLit, lit);
          // 云边银边
          float rim = cover * (1.0 - cover) * 4.0 * pow(sd, 3.0) * sunVis;
          ccol += uSunColor * rim * 1.4;
          ccol += uSunColor * pow(sd, 6.0) * 0.18 * sunVis;
          col = mix(col, ccol * 0.93, cover * 0.95);
        }

        // 地平线柔光
        col = mix(col, uHorColor, exp(-abs(d.y) * 16.0) * 0.13);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // ---------------- 水面 ----------------
  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.3, 0.8, -0.5) },
    uSunColor: { value: new THREE.Color('#fff3d4') },
    uTopColor: { value: new THREE.Color('#0f52c4') },
    uHorColor: { value: new THREE.Color('#8ec5e8') },
    uDeep: { value: new THREE.Color('#0a4d86') },
    uShallow: { value: new THREE.Color('#1bc2d2') },
    uFoam: { value: new THREE.Color('#f4feff') },
    uFogColor: { value: new THREE.Color('#cbeefe') },
    uFogDensity: { value: 0.000075 },
    uSunSpec: { value: 1 },
    uIsland: { value: new THREE.Vector4(0, 0, 10, 0) },
    uRaft: { value: new THREE.Vector4(0, 0, 0, 0) },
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
      uniform vec4 uRaft;
      varying vec3 vWorld; varying float vH; varying vec3 vN;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vWorld.xz;
        float t = uTime;
        float dist = length(cameraPosition - vWorld);
        float detailFade = mix(1.0, 0.35, smoothstep(18.0, 90.0, dist));
        // 多频细碎涟漪（解析导数）
        float dx = 0.050 * cos(p.x * 2.1 + p.y * 1.3 + t * 2.6)
                 + 0.028 * cos(p.x * 4.3 - p.y * 2.2 + t * 3.4)
                 + 0.036 * cos(p.x * 0.9 + p.y * 3.1 + t * 1.9)
                 + 0.014 * cos(p.x * 7.7 + p.y * 5.3 + t * 4.6)
                 + 0.010 * cos(p.x * 11.3 - p.y * 8.9 + t * 5.2);
        float dz = 0.050 * cos(p.y * 2.4 + p.x * 1.1 + t * 2.3)
                 + 0.028 * cos(p.y * 4.6 - p.x * 2.0 + t * 3.1)
                 + 0.036 * cos(p.y * 0.8 + p.x * 3.3 + t * 2.1)
                 + 0.014 * cos(p.y * 8.1 + p.x * 4.4 + t * 4.9)
                 + 0.010 * cos(p.y * 10.7 - p.x * 9.3 + t * 5.6);
        // 噪声梯度（碎浪不规则起伏）
        float e = 0.22;
        vec2 nuv = p * 1.9 + vec2(t * 0.45, -t * 0.36);
        float n0 = noise2(nuv);
        float nX = noise2(nuv + vec2(e * 1.9, 0.0));
        float nZ = noise2(nuv + vec2(0.0, e * 1.9));
        vec2 ngrad = vec2(nX - n0, nZ - n0) * 0.34;
        vec3 N = normalize(vN + vec3(-(dx + ngrad.x) * detailFade, 0.0, -(dz + ngrad.y) * detailFade));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = max(dot(N, V), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        vec3 skyRef = mix(uHorColor, uTopColor, pow(clamp(R.y, 0.0, 1.0), 0.62));
        // 反射里的太阳方位暖光
        vec3 sunAz = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + vec3(1e-5));
        vec3 refAz = normalize(vec3(R.x, 0.0, R.z) + vec3(1e-5));
        skyRef += uSunColor * pow(max(dot(refAz, sunAz), 0.0), 3.0) * exp(-R.y * 4.0) * 0.28;

        // 水体颜色：深浅 + 波峰透光 + 浪谷压暗
        float shallowMix = smoothstep(-0.06, 0.25, vH) * 0.5 + 0.1;
        vec3 body = mix(uDeep, uShallow, shallowMix);
        body += uShallow * 0.2 * pow(clamp((vH + 0.06) / 0.32, 0.0, 1.0), 1.8);
        body *= 0.8 + 0.2 * smoothstep(-0.2, 0.15, vH);
        vec3 col = mix(body, skyRef, clamp(fres * 0.86, 0.0, 1.0));

        // 太阳高光（三瓣 + 闪烁）
        vec3 H = normalize(uSunDir + V);
        float ndh = max(dot(N, H), 0.0);
        float sparkle = 0.65 + 0.7 * noise2(p * 5.5 + vec2(t * 1.1, -t * 0.7));
        float spec = (pow(ndh, 1500.0) * 16.0 + pow(ndh, 260.0) * 2.2 + pow(ndh, 26.0) * 0.22);
        col += uSunColor * spec * mix(1.0, sparkle, clamp(pow(ndh, 30.0), 0.0, 1.0)) * uSunSpec;

        // 波峰白沫（纹理化破碎）
        float crestNoise = noise2(p * 1.6 + vec2(t * 0.5, -t * 0.35));
        float foamPat = smoothstep(0.28, 0.78, fbm3(p * 2.4 + vec2(t * 0.18, -t * 0.1)));
        float crest = smoothstep(0.2, 0.31, vH + (dx + dz) * 0.22 + crestNoise * 0.03 + ngrad.x * 0.03);
        col = mix(col, uFoam, crest * (0.06 + 0.3 * foamPat));
        // 拉长的泡沫丝线
        float streak = smoothstep(0.62, 0.86, noise2(vec2(p.x * 1.1 + t * 0.2, p.y * 4.6 - t * 0.1)))
                     * smoothstep(0.08, 0.2, vH) * smoothstep(55.0, 12.0, dist);
        col = mix(col, uFoam, streak * 0.08);

        // 小岛岸边浪花（双圈 + 拍岸脉动）
        if (uIsland.w > 0.5) {
          float d = length(p - uIsland.xy);
          float band = smoothstep(uIsland.z - 0.7, uIsland.z + 0.1, d) * (1.0 - smoothstep(uIsland.z + 0.1, uIsland.z + 1.9, d));
          float pulse = 0.5 + 0.5 * sin(t * 1.9 + d * 1.6 + crestNoise * 5.0);
          float breakN = 0.45 + 0.55 * noise2(p * 3.1 + vec2(t * 0.3, 0.0));
          float inner = smoothstep(uIsland.z - 0.25, uIsland.z + 0.15, d) * (1.0 - smoothstep(uIsland.z + 0.15, uIsland.z + 0.75, d));
          col = mix(col, uFoam, clamp(band * pulse * breakN * 0.48 + inner * 0.28 * (0.55 + 0.45 * pulse), 0.0, 0.78));
        }

        // 木筏四周拍打浪花（椭圆包围盒归一化）
        if (uRaft.z > 0.1) {
          vec2 q = (p - uRaft.xy) / uRaft.zw;
          float rd = length(q);
          float th = 0.3 / min(uRaft.z, uRaft.w);
          float band = smoothstep(1.0 - th * 0.2, 1.0 + th * 0.05, rd) * (1.0 - smoothstep(1.0 + th * 0.05, 1.0 + th * 0.95, rd));
          float rn = noise2(p * 3.6 + vec2(t * 0.55, -t * 0.38));
          float pulse = 0.5 + 0.5 * sin(t * 2.3 + rd * 9.0 + rn * 4.2);
          float brk = 0.3 + 0.7 * smoothstep(0.3, 0.75, fbm3(p * 2.7 + vec2(t * 0.3, 0.0)));
          col = mix(col, uFoam, band * pulse * (0.07 + 0.32 * rn) * brk);
        }

        // 距离雾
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

  scene.fog = new THREE.FogExp2(0xcbeefe, 0.0082);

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
    skyUniforms.uDusk.value = dusk;
    skyUniforms.uDuskColor.value.copy(PAL.duskPink);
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
      sun.intensity = 3.15 * Math.pow(smooth(-0.03, 0.3, elev), 0.75);
    } else {
      sun.position.copy(moonDir).multiplyScalar(70);
      sun.color.copy(PAL.moon);
      sun.intensity = 0.42 * night;
    }
    hemi.color.copy(new THREE.Color().copy(PAL.hemiSkyNight).lerp(PAL.hemiSkyDay, day));
    hemi.groundColor.copy(new THREE.Color().copy(PAL.hemiGroundNight).lerp(PAL.hemiGroundDay, day));
    hemi.intensity = 0.48 + day * 0.46;
    scene.fog.color.copy(hor);
    renderer.toneMappingExposure = 0.94 + day * 0.1;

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
  function setRaftShore(x, z, hx, hz, enabled) {
    if (enabled) waterUniforms.uRaft.value.set(x, z, hx, hz);
    else waterUniforms.uRaft.value.set(0, 0, 0, 0);
  }

  return { sky, water, hemi, sun, textures: T, setTime, update, setShore, setRaftShore, state, uniforms: { sky: skyUniforms, water: waterUniforms } };
}