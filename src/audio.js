// WebAudio 程序化音效与环境声（海浪、风、海鸥、操作反馈），不依赖任何音频文件
export function createAudio() {
  let ctx = null, master = null, ambGain = null, surfGain = null, windGain = null;
  let noiseBuf = null;
  let muted = false;
  let lastGull = 0, lastCricket = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);

    // 2 秒噪声缓冲
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b = 0.985 * b + 0.015 * w;
      d[i] = w * 0.55 + b * 2.2;
    }

    // 海浪低频涌动
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.4;
    ambGain = ctx.createGain(); ambGain.gain.value = 0.16;
    src.connect(lp).connect(ambGain).connect(master);
    src.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.07;
    lfo.connect(lfoG).connect(ambGain.gain); lfo.start();

    // 浪花高频刷响
    const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 0.5;
    surfGain = ctx.createGain(); surfGain.gain.value = 0.045;
    src2.connect(bp).connect(surfGain).connect(master);
    src2.start();
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.21;
    const lfoG2 = ctx.createGain(); lfoG2.gain.value = 0.03;
    lfo2.connect(lfoG2).connect(surfGain.gain); lfo2.start();

    // 风声
    const src3 = ctx.createBufferSource(); src3.buffer = noiseBuf; src3.loop = true;
    const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 520; bp2.Q.value = 0.8;
    windGain = ctx.createGain(); windGain.gain.value = 0.018;
    src3.connect(bp2).connect(windGain).connect(master);
    src3.start();
  }

  function tone(freq, dur, { type = 'sine', gain = 0.18, to = null, delay = 0, attack = 0.008 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  function noise(dur, { type = 'lowpass', freq = 800, q = 0.8, gain = 0.2, to = null, delay = 0 } = {}) {
    if (!ctx || !noiseBuf) return;
    const t0 = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t0); s.stop(t0 + dur + 0.03);
  }

  const SFX = {
    click() { tone(520, 0.07, { type: 'triangle', gain: 0.12, to: 640 }); },
    open() { tone(380, 0.09, { type: 'sine', gain: 0.1, to: 520 }); noise(0.08, { type: 'highpass', freq: 2000, gain: 0.05 }); },
    close() { tone(480, 0.08, { type: 'sine', gain: 0.09, to: 330 }); },
    error() { tone(180, 0.14, { type: 'square', gain: 0.06, to: 120 }); },
    pickup() { tone(660, 0.08, { type: 'triangle', gain: 0.14, to: 880 }); tone(990, 0.1, { type: 'triangle', gain: 0.1, delay: 0.06, to: 1180 }); },
    craft() { noise(0.08, { type: 'bandpass', freq: 900, gain: 0.25 }); tone(440, 0.1, { type: 'triangle', gain: 0.12, delay: 0.08, to: 660 }); tone(880, 0.12, { type: 'triangle', gain: 0.09, delay: 0.16 }); },
    build() { noise(0.12, { type: 'lowpass', freq: 420, gain: 0.32 }); tone(150, 0.12, { type: 'sine', gain: 0.2, to: 90 }); },
    repair() { noise(0.06, { type: 'bandpass', freq: 1200, gain: 0.2 }); tone(300, 0.1, { type: 'triangle', gain: 0.12, delay: 0.06, to: 420 }); },
    throw() { noise(0.28, { type: 'bandpass', freq: 500, to: 1800, gain: 0.18, q: 1.5 }); tone(300, 0.22, { type: 'sine', gain: 0.08, to: 620 }); },
    hookHit() { tone(1250, 0.09, { type: 'square', gain: 0.07, to: 900 }); noise(0.08, { type: 'highpass', freq: 2500, gain: 0.1 }); },
    splash() { noise(0.35, { type: 'lowpass', freq: 1600, to: 380, gain: 0.26 }); noise(0.18, { type: 'bandpass', freq: 900, gain: 0.1, delay: 0.05 }); },
    reel() { tone(260, 0.05, { type: 'square', gain: 0.05 }); for (let i = 1; i < 8; i++) tone(260 + i * 12, 0.035, { type: 'square', gain: 0.04, delay: i * 0.09 }); },
    cast() { noise(0.25, { type: 'bandpass', freq: 900, to: 2200, gain: 0.14, q: 1.4 }); },
    fishBite() { tone(880, 0.1, { type: 'triangle', gain: 0.2, to: 1150 }); tone(1320, 0.12, { type: 'triangle', gain: 0.14, delay: 0.09 }); },
    fishCatch() { tone(660, 0.1, { type: 'triangle', gain: 0.16 }); tone(880, 0.1, { type: 'triangle', gain: 0.16, delay: 0.08 }); tone(1320, 0.22, { type: 'triangle', gain: 0.16, delay: 0.16 }); noise(0.2, { type: 'lowpass', freq: 1200, gain: 0.12 }); },
    eat() { noise(0.09, { type: 'bandpass', freq: 700, gain: 0.22 }); noise(0.09, { type: 'bandpass', freq: 600, gain: 0.2, delay: 0.13 }); noise(0.1, { type: 'bandpass', freq: 650, gain: 0.18, delay: 0.26 }); },
    drink() { tone(420, 0.09, { type: 'sine', gain: 0.12, to: 300 }); tone(380, 0.09, { type: 'sine', gain: 0.11, to: 260, delay: 0.14 }); tone(350, 0.1, { type: 'sine', gain: 0.1, to: 230, delay: 0.28 }); },
    chop() { noise(0.09, { type: 'bandpass', freq: 650, gain: 0.32 }); tone(140, 0.09, { type: 'sine', gain: 0.16, to: 90 }); },
    treeFall() { noise(0.5, { type: 'lowpass', freq: 500, to: 150, gain: 0.3 }); noise(0.25, { type: 'bandpass', freq: 350, gain: 0.22, delay: 0.3 }); },
    rock() { tone(900, 0.05, { type: 'square', gain: 0.07, to: 600 }); noise(0.07, { type: 'bandpass', freq: 2200, gain: 0.14 }); },
    sharkWarn() { tone(90, 0.6, { type: 'sawtooth', gain: 0.1, to: 55 }); tone(70, 0.5, { type: 'sine', gain: 0.14, to: 45, delay: 0.15 }); noise(0.5, { type: 'lowpass', freq: 180, gain: 0.2 }); },
    sharkBite() { noise(0.16, { type: 'lowpass', freq: 300, gain: 0.45 }); tone(110, 0.16, { type: 'square', gain: 0.14, to: 55 }); noise(0.12, { type: 'bandpass', freq: 1100, gain: 0.16, delay: 0.04 }); },
    sharkHit() { tone(160, 0.14, { type: 'sine', gain: 0.26, to: 70 }); noise(0.14, { type: 'lowpass', freq: 500, gain: 0.3 }); },
    sharkFlee() { noise(0.35, { type: 'lowpass', freq: 900, to: 200, gain: 0.3 }); tone(200, 0.4, { type: 'sine', gain: 0.14, to: 70 }); },
    spear() { noise(0.14, { type: 'bandpass', freq: 900, to: 1800, gain: 0.14, q: 1.2 }); },
    dock() { noise(0.2, { type: 'lowpass', freq: 600, gain: 0.2 }); tone(220, 0.18, { type: 'triangle', gain: 0.1, to: 160 }); },
    death() { tone(300, 0.7, { type: 'sine', gain: 0.16, to: 80 }); tone(200, 0.9, { type: 'triangle', gain: 0.12, to: 60, delay: 0.15 }); },
    consume() { tone(600, 0.12, { type: 'sine', gain: 0.1, to: 900 }); },
  };

  function play(name) {
    if (!ctx || muted) return;
    const f = SFX[name];
    if (f) { try { f(); } catch (e) { /* 忽略音频异常 */ } }
  }

  function update(dt, { day = 1 } = {}) {
    if (!ctx) return;
    const now = ctx.currentTime;
    // 白天海鸥、夜晚虫鸣
    if (day > 0.5 && now - lastGull > 7 + Math.random() * 10) {
      lastGull = now;
      const base = 1500 + Math.random() * 500;
      tone(base, 0.18, { type: 'sawtooth', gain: 0.025, to: base * 1.35 });
      tone(base * 1.2, 0.22, { type: 'sawtooth', gain: 0.02, to: base * 0.8, delay: 0.2 });
    }
    if (day < 0.3 && now - lastCricket > 1.2 + Math.random() * 2) {
      lastCricket = now;
      for (let i = 0; i < 3; i++) tone(4200 + Math.random() * 400, 0.04, { type: 'sine', gain: 0.012, delay: i * 0.07 });
    }
  }

  function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; }
  function isMuted() { return muted; }

  return { init, play, update, setMuted, isMuted };
}