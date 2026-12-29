// 界面层：HUD、触屏摇杆/按钮、背包制作、设施面板、建造条、主菜单/暂停/死亡
import {
  ITEMS, TOOLS, RECIPES, BUILDS, COOK_MAP, GRILL, PURIFIER, DAY_LENGTH, formatTime,
} from './config.js';
import { icon } from './icons.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function costHTML(cost, game) {
  return Object.keys(cost).map((k) => {
    const ok = game.count(k) >= cost[k];
    return `<span class="chip ${ok ? '' : 'no'}">${icon(ITEMS[k].icon)}${ITEMS[k].name}×${cost[k]}</span>`;
  }).join('');
}
function effText(food) {
  const parts = [];
  if (food.hunger) parts.push(`饱食${food.hunger > 0 ? '+' : ''}${food.hunger}`);
  if (food.thirst) parts.push(`水分${food.thirst > 0 ? '+' : ''}${food.thirst}`);
  if (food.health) parts.push(`生命${food.health > 0 ? '+' : ''}${food.health}`);
  return parts.join(' ');
}
function shortPrompt(label) {
  return String(label || '').replace(/^(使用|收取|修理|砍伐|开采|打开|挖|拔|摘|添加|放下)/, '').slice(0, 4) || '互动';
}
// Raft 制作界面左侧分类页签（真实 Raft 布局：竖向分类列 + 配方列表 + 材料需求 + INVENTORY）
const CRAFT_CATS = [
  { id: 'all', name: '全部', icon: 'cg_all' },
  { id: 'tool', name: '工具', icon: 'cg_tool', recipes: ['fishing_rod', 'spear'] },
  { id: 'res', name: '资源', icon: 'cg_res', recipes: ['rope'] },
];

export class UI {
  constructor(game, opts) {
    this.game = game;
    this.opts = opts;
    this.audio = opts.audio;
    this.modalKind = null;
    this.openStruct = null;
    this.craftCat = 'all';
    this.craftSel = null;
    this.invTab = 'all';
    this.buildClosed = false;
    this.sp = {};
    this.lastHud = {};
    this.keys = { up: false, down: false, left: false, right: false };
    this.joy = { id: null, x: 0, y: 0 };
    this.look = { id: null, x: 0, y: 0 };
    this.locked = false;
    const _qs = new URLSearchParams(location.search);
    this.isTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && !_qs.has('notouch');
    if (_qs.get('touch') === '1' || window.__FORCE_TOUCH__) this.isTouch = true;

    this.el = {
      hud: $('hud'), menu: $('menu'), pause: $('pause'), death: $('death'), modal: $('modal'), modalCard: $('modalCard'),
      boot: $('boot'), canvas: $('gl'),
      dayIcon: $('dayIcon'), dayText: $('dayText'),
      barHealth: $('barHealth'), barHunger: $('barHunger'), barThirst: $('barThirst'),
      numHealth: $('numHealth'), numHunger: $('numHunger'), numThirst: $('numThirst'),
      prompt: $('prompt'), promptText: $('promptText'), promptKey: $('promptKey'),
      dockBtn: $('dockBtn'), toasts: $('toasts'), hotbar: $('hotbar'),
      buildSheet: $('buildSheet'), buildHint: $('buildHint'), buildCards: $('buildCards'),
      buildIcon: $('buildIcon'), buildName: $('buildName'), buildDesc: $('buildDesc'), buildReq: $('buildReq'),
      btnPlace: $('btnPlace'), btnCancelBuild: $('btnCancelBuild'), btnBuildClose: $('btnBuildClose'),
      aimHint: $('aimHint'), crosshair: $('crosshair'),
      btnUse: $('btnUse'), btnUseText: $('btnUseText'), btnUseIcon: $('btnUseIcon'), btnInteract: $('btnInteract'),
      joyZone: $('joyZone'), joyBase: $('joyBase'), joyKnob: $('joyKnob'),
      qseg: $('qseg'),
    };

    // 图标注入
    $('vicHealth').innerHTML = icon('r_heart');
    $('vicHunger').innerHTML = icon('r_hunger');
    $('vicThirst').innerHTML = icon('r_thirst');
    $('btnCraft').innerHTML = icon('backpack');
    $('btnPause').innerHTML = icon('menu');
    this.el.dayIcon.innerHTML = icon('sun');
    document.querySelector('#btnContinue .bi').innerHTML = icon('play');
    document.querySelector('#btnNewGame .bi').innerHTML = icon('play');
    document.querySelector('#btnSound .bi').innerHTML = icon('sound');
    document.querySelector('#btnHelp .bi').innerHTML = icon('help');
    this.el.btnUseIcon.innerHTML = icon('hook');
    this.el.promptKey.textContent = this.isTouch ? '点' : 'E';
    this.el.btnBuildClose.innerHTML = icon('close');

    if (this.isTouch) document.body.classList.add('touch');

    this.buildHotbar();
    this.buildBuildCards();
    this.bind();
    this.syncQuality(this.opts.getQuality());
    this.syncSound();
  }

  // ------------------------------------------------------------ 构建固定 DOM
  buildHotbar() {
    this.slots = {};
    this.el.hotbar.innerHTML = TOOLS.map((t, i) => `
      <button class="slot" data-tool="${t.id}">
        ${icon(t.icon)}
        <span class="k">${i + 1}</span>
        <span class="nm">${t.name}</span>
        <span class="lock hidden">${icon('lock')}</span>
      </button>`).join('');
    this.el.hotbar.querySelectorAll('.slot').forEach((b) => {
      this.slots[b.dataset.tool] = b;
      b.addEventListener('click', () => {
        this.audio.init(); this.audio.play('click');
        this.game.setTool(b.dataset.tool);
      });
    });
  }

  buildBuildCards() {
    this.el.buildCards.innerHTML = BUILDS.map((b) => `
      <button class="btab" data-build="${b.id}" title="${b.name}">${icon(b.icon)}</button>`).join('');
    this.btabs = {};
    this.el.buildCards.querySelectorAll('.btab').forEach((b) => {
      this.btabs[b.dataset.build] = b;
      b.addEventListener('click', () => {
        this.audio.init(); this.audio.play('click');
        this.game.setBuildMode(b.dataset.build);
      });
    });
  }

  // ------------------------------------------------------------ 事件绑定
  bind() {
    const g = this.game;
    $('btnCraft').addEventListener('click', () => { this.audio.play('click'); this.openCraft(); });
    $('btnPause').addEventListener('click', () => { this.audio.play('click'); this.opts.onPause(); });

    this.el.btnUse.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.audio.init(); this.doUse();
    });
    this.el.btnInteract.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.audio.init(); g.interact();
    });
    this.el.dockBtn.addEventListener('click', () => { this.audio.play('click'); g.toggleDock(); });
    this.el.btnPlace.addEventListener('click', () => { this.audio.init(); g.tryPlaceBuild(); });
    this.el.btnCancelBuild.addEventListener('click', () => { this.audio.play('close'); g.setBuildMode(null); });
    this.el.btnBuildClose.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.play('close');
      g.setBuildMode(null);
      this.buildClosed = true;
      this.lastHud.hint = null; this.lastHud.buildHint = null;
    });

    // 主菜单
    $('btnNewGame').addEventListener('click', () => { this.audio.init(); this.audio.play('click'); this.opts.onNewGame(); });
    $('btnContinue').addEventListener('click', () => { this.audio.init(); this.audio.play('click'); this.opts.onContinue(); });
    $('btnSound').addEventListener('click', () => this.toggleSound());
    $('btnPauseSound').addEventListener('click', () => this.toggleSound());
    $('btnHelp').addEventListener('click', () => { this.audio.play('click'); this.openHelp(); });
    $('btnPauseHelp').addEventListener('click', () => { this.audio.play('click'); this.openHelp(); });
    this.el.qseg.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { this.audio.play('click'); this.opts.onQuality(b.dataset.q); });
    });

    // 暂停
    $('btnResume').addEventListener('click', () => { this.audio.play('click'); this.opts.onResume(); });
    $('btnSaveMenu').addEventListener('click', () => { this.audio.play('click'); this.opts.onMenu(); });
    $('btnResetSave').addEventListener('click', () => {
      if (this._resetConfirm) {
        this._resetConfirm = false;
        try { localStorage.removeItem('raft_fan_save_v1'); } catch (e) { /* ignore */ }
        $('btnResetSave').textContent = '已重置';
        this.audio.play('click');
        this.opts.onSaveCleared();
      } else {
        this._resetConfirm = true;
        $('btnResetSave').textContent = '再点一次确认重置';
        setTimeout(() => { if (this._resetConfirm) { this._resetConfirm = false; $('btnResetSave').textContent = '重置存档'; } }, 2600);
      }
    });

    // 死亡
    $('btnRespawn').addEventListener('click', () => { this.audio.play('click'); this.hideDeath(); g.respawn(); });
    $('btnDeathMenu').addEventListener('click', () => { this.audio.play('click'); this.hideDeath(); this.opts.onMenu(); });

    // 弹窗内事件委托
    this.el.modalCard.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      const id = el.dataset.id;
      const idx = Number(el.dataset.i);
      if (act === 'close') { this.closeModal(); return; }
      if (act === 'cat') {
        this.craftCat = id; this.craftSel = null; this.audio.play('click');
        if (this.modalKind === 'craft') this.renderCraft(true);
        return;
      }
      if (act === 'pick') {
        this.craftSel = id; this.audio.play('click');
        if (this.modalKind === 'craft') this.renderCraft(true);
        return;
      }
      if (act === 'invtab') {
        this.invTab = id; this.audio.play('click');
        if (this.modalKind === 'craft') this.renderCraft(true);
        return;
      }
      if (act === 'consume') {
        g.consumeItem(id);
        if (this.modalKind === 'craft') this.renderCraft(true);
        return;
      }
      if (act === 'craft') {
        g.craft(id);
        if (this.modalKind === 'craft') this.renderCraft(true);
        return;
      }
      if (this.modalKind === 'structure' && this.openStruct) {
        const st = this.openStruct;
        if (act === 'addFuel') { st.type === 'purifier' ? g.purifierAddFuel(st) : g.grillAddFuel(st); this.renderStructure(); }
        else if (act === 'collect') { g.purifierCollect(st); this.renderStructure(); }
        else if (act === 'put') { g.grillPut(st, id); this.renderStructure(); }
        else if (act === 'take') { g.grillTake(st, idx); this.renderStructure(); }
        else if (act === 'netCollect') { g.netCollect(st); this.renderStructure(); }
      }
    });

    // 键盘
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));

    // 鼠标视角 & 指针锁定
    const canvas = this.el.canvas;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        if (g.state === 'playing' && !this.modalOpen) {
          this.look.id = e.pointerId; this.look.x = e.clientX; this.look.y = e.clientY;
        }
        return;
      }
      if (g.state !== 'playing' || this.modalOpen) return;
      if (document.pointerLockElement === canvas) {
        this.audio.init();
        this.doUse();
      } else {
        this.requestLock();
      }
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = (document.pointerLockElement === canvas);
      $('crosshair').style.opacity = this.locked ? '1' : '';
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.locked || g.state !== 'playing' || this.modalOpen) return;
      g.player.yaw -= e.movementX * 0.0022;
      g.player.pitch = clamp(g.player.pitch - e.movementY * 0.0020, -1.2, 1.05);
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch' || this.look.id !== e.pointerId) return;
      if (g.state !== 'playing' || this.modalOpen) { this.look.id = null; return; }
      const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y;
      this.look.x = e.clientX; this.look.y = e.clientY;
      g.player.yaw -= dx * 0.0044;
      g.player.pitch = clamp(g.player.pitch - dy * 0.0038, -1.2, 1.05);
    });
    const endLook = (e) => { if (e.pointerId === this.look.id) this.look.id = null; };
    window.addEventListener('pointerup', endLook);
    window.addEventListener('pointercancel', endLook);

    // 触屏摇杆
    const jz = this.el.joyZone;
    jz.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.audio.init();
      this.joy.id = e.pointerId;
      try { jz.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.updateJoy(e);
    });
    jz.addEventListener('pointermove', (e) => { if (e.pointerId === this.joy.id) this.updateJoy(e); });
    const endJoy = (e) => {
      if (e.pointerId !== this.joy.id) return;
      this.joy.id = null; this.joy.x = 0; this.joy.y = 0;
      this.el.joyKnob.style.transform = '';
    };
    jz.addEventListener('pointerup', endJoy);
    jz.addEventListener('pointercancel', endJoy);

    // 失焦时清空按键
    window.addEventListener('blur', () => {
      this.keys = { up: false, down: false, left: false, right: false };
      this.joy.id = null; this.joy.x = 0; this.joy.y = 0;
      this.look.id = null;
      this.el.joyKnob.style.transform = '';
    });
  }

  updateJoy(e) {
    const r = this.el.joyBase.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const max = r.width * 0.36;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    this.el.joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
    this.joy.x = dx / max;
    this.joy.y = -dy / max;
  }

  clearInputs() {
    this.keys = { up: false, down: false, left: false, right: false };
    this.joy.id = null; this.joy.x = 0; this.joy.y = 0;
    this.look.id = null;
    if (this.el && this.el.joyKnob) this.el.joyKnob.style.transform = '';
  }

  requestLock() {
    const c = this.el.canvas;
    if (c.requestPointerLock) { try { c.requestPointerLock(); } catch (e) { /* ignore */ } }
  }
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  onKeyDown(e) {
    const g = this.game;
    const k = e.code;
    if (k === 'Escape') {
      if (this.modalOpen) { this.closeModal(); e.preventDefault(); return; }
      if (g.state === 'playing') { this.opts.onPause(); e.preventDefault(); return; }
      if (g.state === 'paused') { this.opts.onResume(); e.preventDefault(); return; }
      return;
    }
    if (this.modalOpen) {
      if (k === 'KeyB' || k === 'Tab') { this.closeModal(); e.preventDefault(); }
      return;
    }
    if (g.state !== 'playing') return;
    if (e.repeat) return;
    if (k === 'KeyW' || k === 'ArrowUp') this.keys.up = true;
    else if (k === 'KeyS' || k === 'ArrowDown') this.keys.down = true;
    else if (k === 'KeyA' || k === 'ArrowLeft') this.keys.left = true;
    else if (k === 'KeyD' || k === 'ArrowRight') this.keys.right = true;
    else if (k === 'KeyE') { this.audio.init(); g.interact(); }
    else if (k === 'KeyF') { this.audio.init(); g.toggleDock(); }
    else if (k === 'KeyB' || k === 'Tab') { this.audio.play('click'); this.openCraft(); e.preventDefault(); }
    else if (k === 'Digit1') g.setTool('hook');
    else if (k === 'Digit2') g.setTool('rod');
    else if (k === 'Digit3') g.setTool('spear');
    else if (k === 'Digit4') g.setTool('hammer');
  }

  onKeyUp(e) {
    const k = e.code;
    if (k === 'KeyW' || k === 'ArrowUp') this.keys.up = false;
    else if (k === 'KeyS' || k === 'ArrowDown') this.keys.down = false;
    else if (k === 'KeyA' || k === 'ArrowLeft') this.keys.left = false;
    else if (k === 'KeyD' || k === 'ArrowRight') this.keys.right = false;
  }

  doUse() {
    const g = this.game;
    if (g.state !== 'playing' || this.modalOpen) return;
    // 建造菜单已关闭时，使用键 / 左键重新打开建造菜单
    if (g.tool === 'hammer' && !g.buildMode && this.buildClosed) {
      this.buildClosed = false;
      this.audio.init(); this.audio.play('open');
      this.lastHud.hint = null; this.lastHud.buildHint = null;
      return;
    }
    g.primaryAction();
  }

  // ------------------------------------------------------------ 覆盖层控制
  hideBoot() { this.el.boot.classList.add('done'); setTimeout(() => this.el.boot.classList.add('hidden'), 600); }
  showMenu() {
    this.el.menu.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.death.classList.add('hidden');
    this.closeModal(true);
    $('btnContinue').classList.toggle('hidden', !this.opts.hasSave());
    this.releaseLock();
  }
  showGame() {
    this.el.menu.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.death.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
  }
  showPause() {
    this.el.pause.classList.remove('hidden');
    this.clearInputs();
    this.closeModal(true);
    this.releaseLock();
  }
  hidePause() { this.el.pause.classList.add('hidden'); }
  showDeath() {
    this.el.death.classList.remove('hidden');
    this.closeModal(true);
    this.releaseLock();
  }
  hideDeath() { this.el.death.classList.add('hidden'); }

  // ------------------------------------------------------------ 音效 / 画质
  toggleSound() {
    const muted = !this.audio.isMuted();
    this.audio.setMuted(muted);
    try { localStorage.setItem('raft_fan_muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    this.syncSound();
  }
  syncSound() {
    const on = !this.audio.isMuted();
    $('soundText').textContent = '音效 ' + (on ? '开' : '关');
    $('btnSound').classList.toggle('on', on);
    $('btnPauseSound').textContent = '音效：' + (on ? '开' : '关');
  }
  syncQuality(q) {
    this.el.qseg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.q === q));
  }

  // ------------------------------------------------------------ 弹窗
  get modalOpen() { return this.modalKind !== null; }

  openModal() { this.el.modal.classList.remove('hidden'); }
  closeModal(silent = false) {
    if (!this.modalOpen) return;
    this.modalKind = null; this.openStruct = null; this.sp = {};
    this.el.modal.classList.add('hidden');
    if (!silent) this.audio.play('close');
    this.opts.onModalClosed && this.opts.onModalClosed();
  }

  toast(item, n) {
    const def = ITEMS[item];
    if (!def) return;
    this._pushToast(`<div class="toast">${icon(def.icon)}<span>${def.name} ×${n}</span></div>`);
  }
  toastText(text, iconName) {
    const ic = iconName ? icon(iconName) : '';
    this._pushToast(`<div class="toast plain">${ic}<span>${text}</span></div>`);
  }
  toastUse(item, f) {
    const def = ITEMS[item];
    if (!def) return;
    const t = effText(f || {});
    this._pushToast(`<div class="toast"><span class="bi" style="width:22px;height:22px">${icon(def.icon)}</span><span>${def.name}${t ? ' · ' + t : ''}</span></div>`);
  }
  _pushToast(html) {
    const box = this.el.toasts;
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const el = tmp.firstElementChild;
    box.appendChild(el);
    while (box.children.length > 6) box.removeChild(box.firstElementChild);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2700);
  }

  // ---------------- 背包与制作
  openCraft() {
    if (this.game.state !== 'playing') return;
    this.modalKind = 'craft'; this.openStruct = null;
    this.renderCraft();
    this.openModal();
    this.releaseLock();
  }

  renderCraft(keepScroll) {
    const g = this.game;
    const prevCard = this.el.modalCard;
    const prevRP = prevCard.querySelector('.rp-list');
    const prevInv = prevCard.querySelector('.inv-grid');
    const rpScroll = keepScroll && prevRP ? prevRP.scrollTop : 0;
    const invScroll = keepScroll && prevInv ? prevInv.scrollTop : 0;

    // 当前分类下的配方
    const cat = CRAFT_CATS.find((c) => c.id === this.craftCat) || CRAFT_CATS[0];
    const list = RECIPES.filter((r) => cat.id === 'all' || (cat.recipes || []).includes(r.id));
    if (!list.find((r) => r.id === this.craftSel)) this.craftSel = list[0] ? list[0].id : null;
    const selR = list.find((r) => r.id === this.craftSel) || null;

    // 左侧分类列
    const catsHTML = CRAFT_CATS.map((c) =>
      `<button class="cat-btn ${c.id === cat.id ? 'on' : ''}" data-act="cat" data-id="${c.id}" title="${c.name}">${icon(c.icon)}</button>`
    ).join('');

    // 配方列表
    const rpHTML = list.length ? list.map((r) => {
      const owned = r.unique && g.tools[r.unique];
      return `<button class="rp-item ${selR && r.id === selR.id ? 'sel' : ''}" data-act="pick" data-id="${r.id}">
        ${icon(r.icon)}<span>${r.name}</span>${owned ? '<span class="rp-done">已拥有</span>' : ''}
      </button>`;
    }).join('') : `<div class="dt-none" style="padding:10px">这个分类下暂时没有配方</div>`;

    // 配方详情 + 材料需求（仿 Raft REQUIREMENTS 面板）
    let dtHTML = '';
    if (selR) {
      const owned = selR.unique && g.tools[selR.unique];
      const can = !owned && g.canAfford(selR.cost);
      const reqHTML = Object.keys(selR.cost).map((k) => {
        const need = selR.cost[k];
        const have = g.count(k);
        const ok = have >= need;
        return `<div class="dt-req-item">${icon(ITEMS[k].icon)}<span>${ITEMS[k].name}</span>
          <span class="cnt ${ok ? 'ok' : 'no'}">${have}/${need}</span></div>`;
      }).join('');
      dtHTML = `
        <div class="rp-head">配方</div>
        <div class="dt-body">
          <div class="dt-top">${icon(selR.icon)}<div><div class="dt-name">${selR.name}</div><div class="dt-desc">${selR.desc}</div></div></div>
          <div class="dt-sec">材料需求 REQUIREMENTS</div>
          <div class="dt-req">${reqHTML}</div>
          <div class="dt-spacer"></div>
          <button class="craft-btn" data-act="craft" data-id="${selR.id}" ${can ? '' : 'disabled'}>${owned ? '已拥有' : '制作 CRAFT'}</button>
        </div>`;
    } else {
      dtHTML = `<div class="rp-head">配方</div><div class="dt-body"><div class="dt-none">从左侧选择要制作的物品。</div></div>`;
    }

    // INVENTORY 网格
    const tabs = [['all', '全部'], ['mat', '材料'], ['food', '食物']];
    const tabsHTML = tabs.map(([id, nm]) =>
      `<button class="inv-tab ${this.invTab === id ? 'on' : ''}" data-act="invtab" data-id="${id}">${nm}</button>`).join('');
    const invKeys = Object.keys(ITEMS).filter((k) => {
      if (g.count(k) <= 0) return false;
      if (this.invTab === 'mat') return ITEMS[k].kind === 'mat';
      if (this.invTab === 'food') return ITEMS[k].kind === 'food';
      return true;
    });
    const invHTML = invKeys.length ? invKeys.map((k) => {
      const def = ITEMS[k];
      const cnt = `<span class="ic">${g.count(k)}</span>`;
      if (def.kind === 'food') {
        return `<button class="inv-slot edible" data-act="consume" data-id="${k}" title="${def.name}：${def.desc}"><span class="eat">吃</span>${icon(def.icon)}${cnt}</button>`;
      }
      return `<div class="inv-slot" title="${def.name}：${def.desc}">${icon(def.icon)}${cnt}</div>`;
    }).join('') : `<div class="inv-empty">${this.invTab === 'all' ? '背包空空的，去海面钩点物资吧' : '这一类还没有物品'}</div>`;

    this.el.modalCard.className = 'modal-card craft-layout';
    this.el.modalCard.innerHTML = `
      <div class="cat-col">${catsHTML}</div>
      <div class="raft-panel rp-panel"><div class="rp-head">制作 CRAFT</div><div class="rp-list">${rpHTML}</div></div>
      <div class="raft-panel dt-panel">${dtHTML}</div>
      <div class="raft-panel inv-panel">
        <div class="inv-head">INVENTORY</div>
        <div class="inv-tabs">${tabsHTML}</div>
        <div class="inv-grid">${invHTML}</div>
        <div class="inv-hint">点击食物直接食用 · 按 Tab / B 关闭</div>
        <div class="inv-foot"></div>
      </div>
      <button class="craft-close" data-act="close" title="关闭">${icon('close')}</button>`;

    const nRP = this.el.modalCard.querySelector('.rp-list');
    const nInv = this.el.modalCard.querySelector('.inv-grid');
    if (nRP && rpScroll) nRP.scrollTop = rpScroll;
    if (nInv && invScroll) nInv.scrollTop = invScroll;
  }

  // ---------------- 设施面板
  openStructure(st) {
    if (this.game.state !== 'playing') return;
    this.modalKind = 'structure'; this.openStruct = st;
    this.renderStructure();
    this.openModal();
    this.releaseLock();
  }

  onStructureGone(st) {
    if (this.openStruct === st) this.closeModal(true);
  }

  renderStructure() {
    const g = this.game;
    const st = this.openStruct;
    if (!st) return;
    let title = '', ic = '', body = '';
    if (st.type === 'purifier') {
      title = '净水器'; ic = 'purifier';
      body = `
        <div class="struct-row"><span class="lbl">燃料</span><div class="pbar warm"><i id="sp-fuel"></i><span id="sp-fuel-t"></span></div></div>
        <div class="struct-row"><span class="lbl">净化进度</span><div class="pbar"><i id="sp-prog"></i><span id="sp-prog-t"></span></div></div>
        <div class="struct-row"><span class="lbl">淡水储量</span><span id="sp-ready" style="font-weight:800;color:#bfe6f5;font-size:14px"></span></div>
        <div class="tips">净水器会自动抽取海水：每份木板/棕榈叶燃料可燃烧约 ${PURIFIER.fuelPerItem} 秒，净化 1 杯淡水需要 ${PURIFIER.cookTime} 秒，最多储存 ${PURIFIER.maxReady} 杯。储满后燃料暂停消耗，记得来收取。</div>
        <div class="act-row">
          <button class="btn small" data-act="addFuel">添加燃料（木板/棕榈叶）</button>
          <button class="btn small green" data-act="collect">收取淡水 <span id="sp-collect-n"></span></button>
        </div>`;
    } else if (st.type === 'grill') {
      title = '烤架'; ic = 'grill';
      let slotsHTML = '';
      for (let i = 0; i < GRILL.slots; i++) {
        const s = st.slots[i];
        if (!s) {
          slotsHTML += `<div class="gslot"><span class="gsn" style="width:auto;color:#9a7a54">空位 ${i + 1}</span></div>`;
        } else {
          const def = ITEMS[s.item];
          slotsHTML += `<div class="gslot">${icon(def.icon)}<span class="gsn">${def.name}</span>
            <div class="pbar warm"><i data-slot-bar="${i}"></i></div><span class="st" data-slot-st="${i}"></span>
            <button class="btn small" data-act="take" data-i="${i}" data-take="${i}">取下</button></div>`;
        }
      }
      const cookables = Object.keys(COOK_MAP).filter((k) => g.count(k) > 0);
      const putHTML = cookables.length ? cookables.map((k) => {
        const def = ITEMS[COOK_MAP[k]];
        return `<button class="put-btn" data-act="put" data-id="${k}">${icon(ITEMS[k].icon)}${ITEMS[k].name} ×${g.count(k)} → ${def.name}</button>`;
      }).join('') : `<span style="font-size:12px;color:#d8c49a">背包里没有可烤的食材（生鱼、土豆、甜菜、生鲨鱼肉）</span>`;
      body = `
        <div class="struct-row"><span class="lbl">火力</span><div class="pbar warm"><i id="sp-fuel"></i><span id="sp-fuel-t"></span></div></div>
        <div class="sub-title">烤架上的食物（每份烤 ${GRILL.cookTime} 秒，烤好后再放 ${GRILL.burnTime} 秒会烤焦）</div>
        <div class="slot-list">${slotsHTML}</div>
        <div class="sub-title">放上烤架</div>
        <div class="put-row">${putHTML}</div>
        <div class="tips">烤架需要木板/棕榈叶作燃料（每份约 ${GRILL.fuelPerItem} 秒）。烤熟的食物更顶饱，还能恢复生命。</div>
        <div class="act-row"><button class="btn small" data-act="addFuel">添加燃料（木板/棕榈叶）</button></div>`;
    } else if (st.type === 'net') {
      title = '收集网'; ic = 'net';
      const keys = Object.keys(st.stored).filter((k) => st.stored[k] > 0);
      const list = keys.length ? keys.map((k) => `<span class="chip" style="font-size:12px;padding:3px 9px 3px 5px">${icon(ITEMS[k].icon)}${ITEMS[k].name} ×${st.stored[k]}</span>`).join('') : `<span style="font-size:12.5px;color:#d8c49a">网里还是空的，漂过的物资会自动被拦下来。</span>`;
      body = `
        <div class="sub-title">网里的收获</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">${list}</div>
        <div class="tips">把收集网建在木筏边缘，漂浮物经过时会被自动拦住，最多存放 10 件物资。</div>
        <div class="act-row"><button class="btn small green" data-act="netCollect" ${keys.length ? '' : 'disabled'}>全部收取</button></div>`;
    }
    this.el.modalCard.className = 'modal-card wood-panel';
    this.el.modalCard.innerHTML = `
      <div class="modal-head">
        <span class="mh-ic">${icon(ic)}</span><h2>${title}</h2>
        <button class="x" data-act="close">${icon('close')}</button>
      </div>
      <div class="modal-body"><div class="struct-wrap">${body}</div></div>`;
    this.sp = {
      fuel: $('sp-fuel'), fuelT: $('sp-fuel-t'), prog: $('sp-prog'), progT: $('sp-prog-t'),
      ready: $('sp-ready'), collectN: $('sp-collect-n'),
      collectBtn: this.el.modalCard.querySelector('[data-act="collect"]'),
      addFuelBtn: this.el.modalCard.querySelector('[data-act="addFuel"]'),
      netBtn: this.el.modalCard.querySelector('[data-act="netCollect"]'),
    };
    this.updateStructureLive();
  }

  updateStructureLive() {
    const st = this.openStruct;
    if (!st || this.modalKind !== 'structure') return;
    const g = this.game;
    if (st.type === 'purifier') {
      const sp = this.sp;
      if (!sp.fuel) return;
      const fp = st.fuel / PURIFIER.maxFuel * 100;
      sp.fuel.style.width = fp + '%'; sp.fuelT.textContent = Math.ceil(st.fuel) + ' 秒';
      const running = st.fuel > 0 && st.waterReady < PURIFIER.maxReady;
      const pp = st.waterReady >= PURIFIER.maxReady ? 100 : st.progress * 100;
      sp.prog.style.width = pp + '%';
      sp.progT.textContent = st.waterReady >= PURIFIER.maxReady ? '已储满' : running ? `净化中 ${Math.floor(st.progress * 100)}%` : '等待燃料';
      sp.ready.textContent = `${st.waterReady} / ${PURIFIER.maxReady} 杯`;
      if (sp.collectN) sp.collectN.textContent = st.waterReady > 0 ? `×${st.waterReady}` : '';
      if (sp.collectBtn) sp.collectBtn.disabled = st.waterReady <= 0;
      if (sp.addFuelBtn) sp.addFuelBtn.disabled = st.fuel >= PURIFIER.maxFuel - 1 || (g.count('plank') + g.count('palm_leaf')) <= 0;
    } else if (st.type === 'grill') {
      const sp = this.sp;
      if (sp.fuel) {
        sp.fuel.style.width = (st.fuel / GRILL.maxFuel * 100) + '%';
        sp.fuelT.textContent = Math.ceil(st.fuel) + ' 秒';
      }
      for (let i = 0; i < GRILL.slots; i++) {
        const s = st.slots[i];
        const bar = this.el.modalCard.querySelector(`[data-slot-bar="${i}"]`);
        const stEl = this.el.modalCard.querySelector(`[data-slot-st="${i}"]`);
        const tk = this.el.modalCard.querySelector(`[data-take="${i}"]`);
        if (!s || !bar) continue;
        const cooking = st.fuel > 0;
        let pct = 0, txt = '', cls = 'st';
        if (s.state === 0) { pct = Math.min(1, s.t / GRILL.cookTime) * 100; txt = cooking ? `${Math.floor(Math.min(1, s.t / GRILL.cookTime) * 100)}%` : '缺燃料'; }
        else if (s.state === 1) { pct = 100; txt = '烤好了'; cls = 'st ready'; }
        else { pct = 100; txt = '烤焦了'; cls = 'st burnt'; }
        bar.style.width = pct + '%';
        stEl.textContent = txt; stEl.className = cls;
        if (tk) tk.disabled = s.state === 0;
      }
      if (sp.addFuelBtn) sp.addFuelBtn.disabled = st.fuel >= GRILL.maxFuel - 1 || (g.count('plank') + g.count('palm_leaf')) <= 0;
    }
  }

  // ---------------- 操作说明
  openHelp() {
    this.modalKind = 'help'; this.openStruct = null;
    const row = (k, v) => `<div style="display:flex;gap:10px;padding:5px 0;border-bottom:1px dashed rgba(255,240,210,.22);font-size:13px"><b style="width:120px;flex:none;color:#f0ddb2">${k}</b><span style="color:#ead9b5;line-height:1.5">${v}</span></div>`;
    this.el.modalCard.className = 'modal-card wood-panel';
    this.el.modalCard.innerHTML = `
      <div class="modal-head"><span class="mh-ic">${icon('help')}</span><h2>操作说明 & 生存指南</h2>
      <button class="x" data-act="close">${icon('close')}</button></div>
      <div class="modal-body">
        ${row('移动', '电脑：WASD / 方向键；手机：左下角摇杆')}
        ${row('视角', '电脑：点击画面锁定鼠标后移动；手机：在画面右侧滑动')}
        ${row('使用工具', '电脑：鼠标左键 / 手机：右下角大按钮。功能随当前工具变化')}
        ${row('互动', '电脑：E 键 / 手机：互动按钮。用于使用设施、修理地基、砍树、采石、采摘、开箱')}
        ${row('停靠 / 启航', '电脑：F 键 / 手机：点击画面中的「靠岸停靠」按钮')}
        ${row('切换工具', '电脑：数字键 1-4；手机：点击底部快捷栏')}
        ${row('背包制作', '电脑：B / Tab 键或右上角背包按钮；手机：右上角背包按钮。左侧分类 → 选配方 → 材料足够点「制作 CRAFT」；点击背包里的食物即可食用')}
        <div class="tips" style="margin-top:12px;line-height:1.7">
          <b>开局流程：</b>用钩爪对准海面漂浮物抛钩 → 打捞木板、塑料、棕榈叶 → 用建造锤（快捷栏第 4 格）扩建地基、建净水器/烤架/收集网。<br>
          <b>生存：</b>饱食度和水分会持续下降，归零后掉血。净水器把海水净化成淡水；烤架把生鱼、土豆、甜菜、鲨鱼肉烤熟。<br>
          <b>鲨鱼：</b>会游过来啃咬木筏地基，连咬 3 次会咬碎一块地基。靠近被咬的地基按 E 用木板修理（重置啃咬次数），或制作木矛，在鲨鱼靠近时点击「突刺」把它赶跑。<br>
          <b>小岛：</b>前方海面会出现小岛，等它漂到木筏前点击「靠岸停靠」抛锚，直接从木筏走到岛上砍棕榈树、采石头、摘水果、开物资箱；点「启航」继续漂流。<br>
          <b>存档：</b>每 8 秒自动保存，切后台或返回主菜单也会保存。
        </div>
      </div>`;
    this.openModal();
    this.audio.play('open');
  }

  // ------------------------------------------------------------ 每帧刷新 HUD
  frame() {
    const g = this.game;
    if (g.state !== 'playing' && g.state !== 'paused' && g.state !== 'dead') {
      return;
    }
    const L = this.lastHud;
    // 生命体征
    const setBar = (el, num, val) => {
      const v = Math.round(val);
      if (L[el.id] !== v) { L[el.id] = v; el.style.width = v + '%'; num.textContent = v; }
    };
    setBar(this.el.barHealth, this.el.numHealth, g.vitals.health);
    setBar(this.el.barHunger, this.el.numHunger, g.vitals.hunger);
    setBar(this.el.barThirst, this.el.numThirst, g.vitals.thirst);
    // 时间
    const h = g.hours();
    const dayStr = `第 ${g.day} 天 · ${formatTime(h)}`;
    if (L.dayStr !== dayStr) {
      L.dayStr = dayStr; this.el.dayText.textContent = dayStr;
      const isDay = g.world.state.day > 0.35;
      if (L.isDay !== isDay) { L.isDay = isDay; this.el.dayIcon.innerHTML = icon(isDay ? 'sun' : 'moon'); }
    }
    // 切走建造锤时重置“已关闭”状态，下次装备建造锤自动展开菜单
    if (g.tool !== 'hammer') this.buildClosed = false;
    // 交叉提示（建造菜单展开时由面板显示提示，避免重复）
    const hammerMenu = g.state === 'playing' && g.tool === 'hammer' && !this.modalOpen && !g.buildMode && !this.buildClosed;
    const hint = g.state === 'playing' && !hammerMenu ? (g.aimHint || '') : '';
    if (L.hint !== hint) { L.hint = hint; this.el.aimHint.textContent = hint; }
    // 互动提示
    const pr = (g.state === 'playing' && g.prompt && !g.buildMode) ? g.prompt.text : '';
    if (L.prompt !== pr) {
      L.prompt = pr;
      this.el.prompt.classList.toggle('hidden', !pr);
      if (pr) this.el.promptText.textContent = pr;
    }
    // 触屏互动按钮
    if (this.isTouch) {
      const showInteract = !!pr;
      this.el.btnInteract.classList.toggle('hidden', !showInteract);
      if (showInteract) {
        const t = shortPrompt(pr);
        if (L.interactLabel !== t) { L.interactLabel = t; this.el.btnInteract.innerHTML = `互动<small>${t}</small>`; }
      }
    }
    // 停靠按钮
    const dp = g.state === 'playing' ? g.dockPrompt : null;
    if (L.dock !== dp) {
      L.dock = dp;
      this.el.dockBtn.classList.toggle('hidden', !dp);
      if (dp) this.el.dockBtn.innerHTML = `${dp}${this.isTouch ? '' : ' <b>F</b>'}`;
    }
    // 快捷栏
    const sig = `${g.tool}|${g.tools.rod}|${g.tools.spear}`;
    if (L.hotsig !== sig) {
      L.hotsig = sig;
      for (const t of TOOLS) {
        const b = this.slots[t.id];
        b.classList.toggle('sel', g.tool === t.id);
        const locked = (t.id === 'rod' && !g.tools.rod) || (t.id === 'spear' && !g.tools.spear);
        b.classList.toggle('locked', locked);
        b.querySelector('.lock').classList.toggle('hidden', !locked);
      }
    }
    // 建造菜单（选择模式：居中 Raft 面板+Γ 形页签；放置模式：快捷栏上方紧凑条）
    const showBuild = hammerMenu;
    const showBuildActive = g.state === 'playing' && g.tool === 'hammer' && !this.modalOpen && !!g.buildMode;
    const showSheet = showBuild || showBuildActive;
    if (L.showSheet !== showSheet || L.sheetPlacing !== showBuildActive) {
      L.showSheet = showSheet; L.sheetPlacing = showBuildActive;
      this.el.buildSheet.classList.toggle('hidden', !showSheet);
      this.el.buildSheet.classList.toggle('placing', showBuildActive);
      this.el.hud.classList.toggle('sheet-on', showBuildActive);
    }
    if (showSheet) {
      const selId = g.buildMode || L.buildSel || BUILDS[0].id;
      const selDef = BUILDS.find((b) => b.id === selId) || BUILDS[0];
      for (const b of BUILDS) {
        const tab = this.btabs[b.id];
        const afford = g.canAfford(b.cost);
        const sel = selId === b.id;
        if (tab._sel !== sel) { tab._sel = sel; tab.classList.toggle('sel', sel); }
        if (tab._afford !== afford) { tab._afford = afford; tab.classList.toggle('dis', !afford); }
      }
      const reqSig = selId + '|' + Object.keys(selDef.cost).map((k) => k + ':' + g.count(k)).join(',');
      if (L.buildSig !== reqSig) {
        L.buildSig = reqSig; L.buildSel = selId;
        this.el.buildIcon.innerHTML = icon(selDef.icon);
        this.el.buildName.textContent = selDef.name;
        this.el.buildDesc.textContent = selDef.desc || '';
        this.el.buildReq.innerHTML = Object.keys(selDef.cost).map((k) => {
          const need = selDef.cost[k], have = g.count(k), ok = have >= need;
          return `<div class="bs-req-item">${icon(ITEMS[k].icon)}<span>${ITEMS[k].name}</span><span class="cnt ${ok ? 'ok' : 'no'}">${have}/${need}</span></div>`;
        }).join('');
      }
      const bHint = showBuildActive ? (g.aimHint || '') : '点击右侧图标选择要建造的设施';
      if (L.buildHint !== bHint) { L.buildHint = bHint; this.el.buildHint.textContent = bHint; }
      const placeVis = !!g.buildMode;
      if (L.placeVis !== placeVis) {
        L.placeVis = placeVis;
        this.el.btnPlace.classList.toggle('hidden', !placeVis);
        this.el.btnCancelBuild.classList.toggle('hidden', !placeVis);
      }
      if (placeVis) {
        const ok = !!(g.buildCandidate && g.buildCandidate.valid);
        this.el.btnPlace.disabled = !ok;
        const txt = '放置 ' + selDef.name;
        if (L.placeTxt !== txt) { L.placeTxt = txt; this.el.btnPlace.textContent = txt; }
      }
    }
    // 触屏使用按钮
    if (this.isTouch) {
      let label = '使用', ic = g.tool, hot = false;
      if (g.buildMode) { label = '放置'; ic = g.buildMode; }
      else if (g.tool === 'hook') { label = g.hook.state === 'idle' ? '抛钩' : '收回'; }
      else if (g.tool === 'rod') {
        if (g.fishing.state === 'idle') label = '抛竿';
        else if (g.fishing.state === 'bite') { label = '收杆!'; hot = true; }
        else if (g.fishing.state === 'reel') label = '收线…';
        else label = '收线';
      } else if (g.tool === 'spear') label = '突刺';
      else if (g.tool === 'hammer') label = '建造';
      const usig = label + '|' + ic + '|' + hot;
      if (L.usig !== usig) {
        L.usig = usig;
        this.el.btnUseText.textContent = label;
        this.el.btnUseIcon.innerHTML = icon(ic);
        this.el.btnUse.classList.toggle('hot', hot);
      }
    }
    // 输入 → 移动向量
    if (g.state === 'playing') {
      if (this.joy.id !== null) {
        g.moveInput.x = this.joy.x; g.moveInput.y = this.joy.y;
      } else if (!this.modalOpen) {
        const kx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
        const ky = (this.keys.up ? 1 : 0) - (this.keys.down ? 1 : 0);
        g.moveInput.x = kx; g.moveInput.y = ky;
      } else { g.moveInput.x = 0; g.moveInput.y = 0; }
    }
    // 设施面板实时刷新
    if (this.modalKind === 'structure') this.updateStructureLive();
    // 暂停按钮在触屏可点
  }
}