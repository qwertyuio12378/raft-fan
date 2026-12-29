// 轻量粒子与水面浪花、烟雾特效
import * as THREE from 'three';

export function createFx(scene, T) {
  const softTex = T.soft;
  const sprites = [];
  const POOL = 96;
  for (let i = 0; i < POOL; i++) {
    const mat = new THREE.SpriteMaterial({ map: softTex, transparent: true, depthWrite: false, opacity: 0 });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    scene.add(sp);
    sprites.push({ sp, life: 0, max: 1, vel: new THREE.Vector3(), grav: 0, s0: 0.1, s1: 1, op: 0.8, active: false });
  }
  const rings = [];
  for (let i = 0; i < 10; i++) {
    const geo = new THREE.RingGeometry(0.47, 0.535, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    scene.add(m);
    rings.push({ mesh: m, life: 0, max: 0.8, active: false, from: 0.5, to: 2.4, op: 0.75 });
  }

  function emit(pos, opts = {}) {
    const {
      vel = [0, 1, 0], spread = 0.5, count = 1, life = 0.8, size0 = 0.25, size1 = 0.9,
      color = 0xffffff, opacity = 0.8, gravity = 0, lift = 0.2, rise = 0,
    } = opts;
    for (let n = 0; n < count; n++) {
      const p = sprites.find((s) => !s.active);
      if (!p) return;
      p.active = true; p.life = 0; p.max = life * (0.75 + Math.random() * 0.5);
      p.sp.visible = true;
      p.sp.position.set(pos.x + (Math.random() - 0.5) * spread, pos.y + (Math.random() - 0.3) * spread * 0.4, pos.z + (Math.random() - 0.5) * spread);
      p.vel.set(vel[0] + (Math.random() - 0.5) * spread * 1.6 + rise * (Math.random() - 0.5), vel[1] + Math.random() * lift, vel[2] + (Math.random() - 0.5) * spread * 1.6 + rise);
      p.grav = gravity; p.s0 = size0 * (0.8 + Math.random() * 0.5); p.s1 = size1 * (0.8 + Math.random() * 0.5);
      p.op = opacity; p.sp.material.color.setHex(color);
      p.sp.material.opacity = opacity;
      p.sp.scale.setScalar(p.s0);
    }
  }

  function ring(pos, opts = {}) {
    const { from = 0.4, to = 2.4, life = 0.8, opacity = 0.75, color = 0xffffff } = opts;
    const r = rings.find((x) => !x.active);
    if (!r) return;
    r.active = true; r.life = 0; r.max = life; r.from = from; r.to = to; r.op = opacity;
    r.mesh.visible = true; r.mesh.position.set(pos.x, Math.max(pos.y, 0.02) + 0.06, pos.z);
    r.mesh.material.color.setHex(color);
    r.mesh.scale.setScalar(from);
    r.mesh.material.opacity = opacity;
  }

  function splash(pos, strength = 1) {
    ring(pos, { from: 0.35, to: 1.9 + strength, life: 0.75, opacity: 0.7 });
    emit(pos, { count: Math.round(6 * strength), life: 0.6, size0: 0.1, size1: 0.3, opacity: 0.55, color: 0xe6f7fb, vel: [0, 2.6, 0], spread: 1.6, lift: 2.0, gravity: -7 });
  }

  function smoke(pos, kind = 'steam') {
    if (kind === 'steam') {
      emit(pos, { count: 1, life: 1.35, size0: 0.08, size1: 0.34, opacity: 0.24, color: 0xf4f1ea, vel: [0, 0.8, 0], spread: 0.16, lift: 0.25, rise: 0.12 });
    } else {
      emit(pos, { count: 1, life: 1.7, size0: 0.1, size1: 0.44, opacity: 0.28, color: 0x5c6066, vel: [0, 0.95, 0], spread: 0.14, lift: 0.25, rise: 0.14 });
    }
  }

  function update(dt) {
    for (const p of sprites) {
      if (!p.active) continue;
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) { p.active = false; p.sp.visible = false; continue; }
      p.vel.y += p.grav * dt;
      p.sp.position.addScaledVector(p.vel, dt);
      p.sp.scale.setScalar(p.s0 + (p.s1 - p.s0) * k);
      p.sp.material.opacity = p.op * (1 - k) * (k < 0.15 ? k / 0.15 : 1);
    }
    for (const r of rings) {
      if (!r.active) continue;
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) { r.active = false; r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * (1 - Math.pow(1 - k, 2)));
      r.mesh.material.opacity = r.op * 0.62 * (1 - k) * (k < 0.12 ? k / 0.12 : 1);
    }
  }

  return { emit, ring, splash, smoke, update };
}