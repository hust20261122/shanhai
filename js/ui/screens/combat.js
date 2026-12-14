// 战斗界面：手牌、拖拽 / 点选出牌、五行轮、敌我单位，以及引擎 fx 接口的全部动画实现
import { h, wait, anim, spd, setBoost, getBoost } from '../dom.js';
import { stage, toStage, rectOf } from '../stage.js';
import { app, settings, meta, persistRun, persistMeta, markSeen } from '../state.js';
import { Combat, NOFX } from '../../engine/combat.js';
import { afterCombat } from '../../engine/run.js';
import { CARDS, SEEDS, cardDesc } from '../../data/cards.js';
import { ENEMIES, ACTS } from '../../data/enemies.js';
import { RELICS } from '../../data/relics.js';
import { POTIONS } from '../../data/potions.js';
import { CHARACTERS } from '../../data/characters.js';
import { STATUS } from '../../engine/statuses.js';
import { EL, ELS, GEN, OVER, isEl, overBy } from '../../core/elements.js';
import { cnNum, clamp } from '../../core/util.js';
import { cardEl, refreshCard, inspectCard, statusInfo, seedDesc, keywordsOf } from '../cardview.js';
import { deckView, toast, tip, hideTip, modal, confirmBox, elementChoice, potionHtml, cardChoice } from '../overlays.js';
import { topbar } from '../topbar.js';
import { ICON, intentIcon, INTENT_NAME } from '../icons.js';
import { sfx, haptic } from '../audio.js';
import * as FX from '../fx.js';
import { landscape, enso, cardArt } from '../art.js';
import { beastArt, hasBeast, heroArt } from '../beasts.js';
import { toRun, music } from '../nav.js';
import { openMenu } from './menu.js';
import { coach } from '../tutorial.js';
import { BARKS, BOSS_LINES } from '../../data/barks.js';
import { enemyName, variantNote } from '../../data/omens.js';

const T = (x, y, r = 0, s = 1) => `translate(${x - 75}px, ${y - 106}px) rotate(${r}deg) scale(${s})`;
const ANG = { wood: -90, fire: -18, earth: 54, metal: 126, water: 198 };
const TIER = { normal: '妖兽', elite: '大妖', boss: '首领' };

export function mount(root) {
  const run = app.run;
  const s = run.combat;
  if (!s) return toRun({ instant: true });
  const ch = CHARACTERS[run.char];
  let L = computeL();
  let busy = false;
  let ending = false;
  let selUid = null; // 选中的手牌
  let hoverUid = null; // 鼠标悬停
  let hoverTarget = null; // 瞄准中的敌人
  let pendingPotion = null; // 待选目标的丹药
  let drag = null;
  let destroyed = false;
  let queued = null; // 出牌动画进行中预约的下一步：{ uid, target } 或 { end: true }
  let lastSrc = ''; // 最近一次伤害来源（用于「最得意的一击」）
  let metaDirty = false;
  const moment = { last: 0, low: false, big: false, mech: false, rec: false }; // 台词与纪录的节流
  const units = new Map();
  const cards = new Map();
  const hideIntent = () => run.relics.some((r) => RELICS[r.id]?.hideIntent);

  // ---------- 骨架 ----------
  const bg = h('div.scr-bg.mist' + (ACTS[run.act].theme === 'guixu' ? '.dark' : ''));
  const shade = h('div.cb-shade' + (ACTS[run.act].theme === 'guixu' ? '.dark' : ''));
  const field = h('div.cb-field');
  const hint = h('div.cb-hint');
  const ctip = h('div.cb-ctip'); // 选中 / 悬停手牌时的释义：完整描述 + 词条解释
  const wheel = h('div.cb-wheel');
  const energy = h('div.cb-energy', { title: '灵力' });
  const pDraw = pileBtn('draw', '抽牌堆', ICON.pile);
  const pDisc = pileBtn('discard', '弃牌堆', ICON.discard);
  const pExh = pileBtn('exhaust', '消耗', ICON.flame);
  const endBtn = h('button.cb-end', { html: '<span>结束回合</span>' });
  const handLayer = h('div.cb-hand');
  const arrow = svgArrow();
  const banner = h('div.cb-banner');
  const tb = topbar({
    onDeck: () => !busy && deckView({ title: '牌组', cards: run.deck }),
    onMenu: () => openMenu({ inCombat: true }),
    onPotion: (i, el) => potionClick(i, el),
  });
  root.append(bg, shade, field, wheel, energy, pDraw.el, pDisc.el, pExh.el, endBtn, hint, handLayer, ctip, arrow.el, banner, tb.el);
  root.classList.add('combat');

  // ---------- 布局 ----------
  function computeL() {
    const W = stage.W,
      H = stage.H,
      P = stage.portrait;
    const small = stage.scale < 0.8;
    const top = 122;
    if (P) {
      const cs = 1.16;
      const handTop = H - 212 * cs - 10;
      const hud = handTop - 60;
      const fieldBot = hud - 44;
      const eBase = Math.round(top + (fieldBot - top) * 0.5);
      const pBase = fieldBot - 64;
      const figP = clamp(pBase - eBase - 100, 110, 168);
      return {
        P, W, H, cs, sel: stage.phone ? 1.7 : 1.62, playS: 1.32, handTop, handX0: stage.phone ? 30 : 10, handX1: W - (stage.phone ? 16 : 10), top, fieldBot,
        eBase, pBase, px: 175, ex0: 16, ex1: W - 16, figMaxE: clamp(eBase - top - 62, 120, 230), figP,
        wheel: { x: W - 168, y: pBase - figP / 2 - 6, r: clamp(figP * 0.6, 70, 88) },
        energy: { x: 70, y: hud }, draw: { x: 164, y: hud + 6 }, discard: { x: W - 252, y: hud + 6 }, exhaust: { x: W - 330, y: hud + 6 }, end: { x: W - 108, y: hud },
        play: { x: W / 2, y: Math.round((top + eBase) / 2 + 60) },
      };
    }
    const cs = small ? 1.16 : 1.06;
    const handTop = H - 212 * cs - 10;
    const fieldBot = handTop - 14;
    const base = fieldBot - 70;
    return {
      // 手牌几乎占满底部：灵力、抽牌堆贴左边，结束回合（方印）、弃牌、消耗贴右边
      P, W, H, cs, sel: small ? 1.52 : 1.32, playS: small ? 1.3 : 1.15, handTop, handX0: 122, handX1: W - 134, top, fieldBot,
      eBase: base, pBase: base, px: Math.max(338, W * 0.24), ex0: W * 0.44, ex1: W - 46,
      figMaxE: clamp(base - top - 56, 120, 240), figP: clamp(base - top - 64, 110, 168),
      wheel: { x: 110, y: H - 356, r: 78 },
      energy: { x: 62, y: H - 198 }, draw: { x: 54, y: H - 58 }, discard: { x: W - 54, y: H - 58 }, exhaust: { x: W - 54, y: H - 124 }, end: { x: W - 70, y: H - 206 },
      play: { x: W * 0.56, y: Math.round((top + base) / 2 + 20) },
    };
  }
  function setBg() {
    bg.style.backgroundImage = `url(${landscape(ACTS[run.act].theme, stage.W, stage.H, run.seed % 97 + (run.floor % 4))})`;
  }
  function place(el, p, w, hgt) {
    el.style.left = p.x - w / 2 + 'px';
    el.style.top = p.y - hgt / 2 + 'px';
  }
  function placeHud() {
    place(energy, L.energy, 96, 96);
    place(pDraw.el, L.draw, 70, 70);
    place(pDisc.el, L.discard, 70, 70);
    place(pExh.el, L.exhaust, 54, 54);
    if (L.P) place(endBtn, L.end, 164, 70);
    else place(endBtn, L.end, 112, 100);
    const r = L.wheel.r;
    const size = r * 2 + 60;
    wheel.style.width = wheel.style.height = size + 'px';
    place(wheel, L.wheel, size, size);
    // 提示条放在放大后的选中牌上方，避免被遮挡
    hint.style.top = Math.min(L.P ? L.handTop - 120 : L.fieldBot - 30, L.H - 212 * L.sel - (L.P ? 14 : 10) - 58) + 'px';
  }

  // ---------- 单位 ----------
  function figSize(u) {
    if (u.isP) return Math.round(L.figP);
    const d = ENEMIES[u.id];
    const base = L.P ? 168 : 148;
    let k = clamp(d.size || 1, 0.72, 1.75);
    if (d.tier === 'boss') k = Math.max(k, 1.45);
    if (u.v?.af === 'ju') k *= 1.15; // 「巨」：画得大一号
    return Math.round(Math.min(L.figMaxE, base * k));
  }
  function makeUnit(u) {
    const isP = !!u.isP;
    const d = isP ? null : ENEMIES[u.id];
    const elk = isP ? 'none' : u.el;
    const glyph = isP ? ch.glyph : d.glyph;
    const tier = isP ? 'player' : d.tier || 'normal';
    const el = h('div.unit.' + (isP ? 'player' : 'enemy') + '.t-' + tier + '.uel-' + elk, { dataset: { uid: u.uid } });
    const intent = isP ? null : h('div.u-intent');
    const fig = h('div.u-fig');
    // 主角与妖兽：程序绘制的水墨全身像（未绘制的沿用墨圈 + 字）
    const drawn = isP || hasBeast(u.id);
    const disc = drawn ? null : h('div.u-disc');
    const ens = drawn ? null : h('img.u-enso', { alt: '', draggable: 'false' });
    const gl = drawn ? null : h('div.u-glyph', { text: glyph });
    const art = drawn ? h('img.u-art', { alt: '', draggable: 'false' }) : null;
    if (drawn) el.classList.add('drawn');
    const elSeal = isP ? null : h('div.u-el', { text: EL[elk].name });
    const ke = isP ? null : h('div.u-ke', { text: '克' });
    const name = h('div.u-name', { text: isP ? ch.name : enemyName(u) });
    if (drawn) fig.append(art, name);
    else fig.append(disc, ens, gl, name);
    if (elSeal) fig.append(elSeal, ke, h('div.u-kill', { text: '斩' }));
    const block = h('div.u-block', { html: `${ICON.shield}<span></span>` });
    const hpFill = h('i.fill');
    const hpLag = h('i.lag');
    const hpTxt = h('span');
    const ghost = h('i.ghost');
    const pv = h('div.u-pv');
    const bar = h('div.u-bar', block, h('div.u-hp', hpLag, hpFill, ghost, hpTxt), pv);
    const sts = h('div.u-sts');
    const move = h('div.u-move');
    el.append(...(intent ? [intent] : []), fig, bar, sts, move);
    const U = { u, el, fig, disc, ens, gl, art, intent, block, hpFill, hpLag, hpTxt, ghost, pv, sts, move, size: 0, x: 0, y: 0, stKey: '', inKey: '' };
    if (isP) {
      U.mech = h('div.u-mech.m-' + run.char);
      fig.append(U.mech);
      U.mechKey = '';
    }
    fig.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isP) return playerTap(U);
      onEnemyTap(u, U);
    });
    sts.addEventListener('click', (e) => {
      const chip = e.target.closest('.st');
      if (!chip) return;
      e.stopPropagation();
      tip(chip, `<div>${statusInfo(chip.dataset.k, u.st[chip.dataset.k] || 0)}</div>`);
    });
    field.append(el);
    units.set(u.uid, U);
    sizeUnit(U);
    return U;
  }
  const pq = [];
  let pqOn = false;
  function paintQ(f) {
    pq.push(f);
    if (pqOn) return;
    pqOn = true;
    requestAnimationFrame(function step() {
      pq.shift()?.();
      if (pq.length) requestAnimationFrame(step);
      else pqOn = false;
    });
  }
  function sizeUnit(U) {
    const sz = figSize(U.u);
    U.size = sz;
    U.el.style.setProperty('--fs', sz + 'px');
    U.el.style.width = Math.max(sz, U.u.isP ? 170 : 150) + 'px';
    if (U.art) {
      // 按实际显示像素取整到 64 的档位，缩放窗口时复用缓存
      const px = clamp(Math.ceil((sz * 1.16 * stage.scale * Math.min(2, devicePixelRatio || 1)) / 64) * 64, 192, 512);
      if (U.artPx !== px) {
        U.artPx = px;
        // 首次绘制每只约 10–30ms：分帧排队，不在进场时一次卡住；画好后墨色淡入
        paintQ(() => {
          if (U.artPx !== px) return;
          U.art.src = U.u.isP ? heroArt(run.char, px) : beastArt(U.u.id, U.u.el, px);
          U.art.classList.add('on');
        });
      }
      return;
    }
    const art = U.u.isP ? cardArt(ELS.includes(ch.els[0]) ? ch.els[0] : 'none', 1) : cardArt(U.u.el, (U.u.uid.charCodeAt(1) || 0) % 3);
    U.disc.style.backgroundImage = `url(${art})`;
    U.ens.src = enso(Math.round(sz * 1.12), U.u.isP ? '#1c1a17' : U.u.el ? EL[U.u.el].deep : '#1c1a17', (U.u.uid.length * 13 + sz) % 50, { width: 0 });
  }
  function posUnit(U, x, base, animate) {
    const w = Math.max(U.size, U.u.isP ? 170 : 150);
    const top = base - U.size - (U.u.isP ? 6 : 46);
    const old = { l: parseFloat(U.el.style.left) || x - w / 2, t: parseFloat(U.el.style.top) || top };
    U.x = x;
    U.y = base - U.size / 2;
    U.el.style.left = x - w / 2 + 'px';
    U.el.style.top = top + 'px';
    if (animate) U.el.animate([{ transform: `translate(${old.l - (x - w / 2)}px, ${old.t - top}px)` }, { transform: 'none' }], { duration: 360 / spd(), easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  function layoutUnits(animate = false) {
    const P = units.get('p') || makeUnit(s.p);
    sizeUnit(P);
    posUnit(P, L.px, L.pBase, false);
    const list = s.enemies.filter((e) => units.has(e.uid) && (e.alive || units.get(e.uid).dying));
    for (const e of list) sizeUnit(units.get(e.uid));
    const gap = L.P ? 14 : 34;
    const widths = list.map((e) => Math.max(units.get(e.uid).size, 140));
    const total = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, list.length - 1);
    const avail = L.ex1 - L.ex0;
    const k = Math.min(1, avail / Math.max(1, total));
    if (k < 1) for (const e of list) {
      const U = units.get(e.uid);
      U.size = Math.round(U.size * Math.max(0.62, k));
      U.el.style.setProperty('--fs', U.size + 'px');
      U.el.style.width = Math.max(U.size, 130) + 'px';
    }
    const widths2 = list.map((e) => Math.max(units.get(e.uid).size, 130 * Math.min(1, k + 0.15)));
    const total2 = widths2.reduce((a, b) => a + b, 0) + gap * k * Math.max(0, list.length - 1);
    let x = L.ex0 + (avail - total2) / 2;
    list.forEach((e, i) => {
      const U = units.get(e.uid);
      const cx = x + widths2[i] / 2;
      x += widths2[i] + gap * k;
      // 竖屏多敌人时错落排布
      const stagger = L.P && list.length >= 3 && i % 2 === 1 ? -24 : 0;
      posUnit(U, cx, L.eBase + stagger, animate);
    });
  }
  function updateUnit(U) {
    const u = U.u;
    const hp = Math.max(0, u.hp);
    const pct = (hp / u.maxHp) * 100;
    U.hpFill.style.width = pct + '%';
    U.hpLag.style.width = pct + '%';
    U.hpTxt.textContent = `${hp}/${u.maxHp}`;
    U.el.classList.toggle('has-block', u.block > 0);
    U.block.querySelector('span').textContent = u.block;
    U.el.classList.toggle('low', hp <= u.maxHp * 0.3);
    // 状态
    const keys = Object.keys(u.st).filter((k) => STATUS[k] && u.st[k]);
    const stKey = keys.map((k) => k + u.st[k]).join(',');
    if (stKey !== U.stKey) {
      U.stKey = stKey;
      U.sts.innerHTML = keys
        .map((k) => {
          const d = STATUS[k];
          const n = u.st[k];
          const power = k.startsWith('p_') || d.kind === 'flag';
          const showN = !(d.kind === 'flag' && n <= 1);
          return `<span class="st s-${k} ${d.debuff ? 'debuff' : power ? 'power' : 'buff'}" data-k="${k}"><b>${d.glyph}</b>${showN ? `<i>${n}</i>` : ''}</span>`;
        })
        .join('');
    }
    // 意图
    if (U.intent) {
      const it = u.intent;
      let key = '';
      if (!u.alive || !it) key = 'none';
      else if (hideIntent()) key = 'hidden';
      else {
        const d = it.dmg != null ? c.previewEnemyDmg(u) : null;
        key = `${it.i}|${d}|${it.hits}`;
      }
      if (key !== U.inKey) {
        U.inKey = key;
        if (key === 'none') U.intent.innerHTML = '';
        else if (key === 'hidden') U.intent.innerHTML = `<span class="ii unknown">${ICON.question}</span>`;
        else {
          const d = it.dmg != null ? c.previewEnemyDmg(u) : null;
          const cls = it.i.startsWith('atk') ? 'atk' : it.i;
          U.intent.innerHTML = `<span class="ii ${cls}">${intentIcon(it.i)}${d != null ? `<b>${d}${it.hits > 1 ? `<small>×${it.hits}</small>` : ''}</b>` : ''}</span>`;
          U.intent.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220 });
        }
      }
    }
    if (u.isP) updateMech(U);
  }
  function updateMech(U) {
    const p = s.p;
    const key = run.char === 'sword' ? 'sw' + p.swords + (p.st.swordInt || 0) : run.char === 'alchemy' ? 'h' + p.heat : 'sd' + p.seeds.map((x) => x.uid + ':' + x.t).join(',');
    if (key === U.mechKey) return;
    U.mechKey = key;
    const m = U.mech;
    if (run.char === 'sword') {
      const n = p.swords;
      let html = '';
      for (let i = 0; i < n; i++) {
        const a = n === 1 ? 0 : -62 + (124 * i) / (n - 1);
        html += `<i class="sw" style="--a:${a}deg;--d:${(i * 0.17).toFixed(2)}s">${ICON.sword}</i>`;
      }
      m.innerHTML = html + (n ? `<span class="mech-n">飞剑 ${n}${p.st.swordInt ? ` · 剑意${p.st.swordInt}` : ''}</span>` : '');
    } else if (run.char === 'alchemy') {
      let seg = '';
      for (let i = 0; i < 10; i++) seg += `<i class="${i < p.heat ? 'on' : ''}"></i>`;
      m.innerHTML = `<div class="furnace${p.heat >= 7 ? ' hot' : ''}${p.heat >= 10 ? ' full' : ''}"><b>鼎</b><div class="heat">${seg}</div><span class="mech-n">炉温 ${p.heat}/10</span></div>`;
    } else {
      m.innerHTML = p.seeds
        .map((sd) => {
          const d = SEEDS[sd.id];
          return `<span class="seed el-${d.el}" data-uid="${sd.uid}" data-id="${sd.id}"><b>${d.glyph}</b><i>${Math.max(0, sd.t)}</i></span>`;
        })
        .join('');
      m.querySelectorAll('.seed').forEach((el) =>
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          tip(el, `<div class="tip-title"><b>${SEEDS[el.dataset.id].name}</b><small>灵种</small></div><div>${seedDesc(el.dataset.id)}</div><div class="tip-note">还需成长 ${el.querySelector('i').textContent} 次</div>`);
        }),
      );
    }
  }
  function figCenter(U) {
    return { x: U.x, y: U.y };
  }
  function playerTap(U) {
    if (selUid || pendingPotion != null) return clearSel();
    const p = s.p;
    const sts = Object.keys(p.st).filter((k) => STATUS[k]).map((k) => `<div>· ${statusInfo(k, p.st[k])}</div>`).join('');
    tip(U.fig, `<div class="tip-title"><b>${ch.title}·${ch.name}</b><small>${ch.sect}</small></div><div>${ch.mech}</div>${sts ? `<div style="margin-top:6px">${sts}</div>` : ''}`);
  }
  function enemyTip(e) {
    const d = ENEMIES[e.id];
    const it = e.intent;
    let itTxt = '';
    if (it) {
      if (hideIntent()) itTxt = '意图：<b>不可知</b>';
      else {
        const dm = it.dmg != null ? c.previewEnemyDmg(e) : null;
        itTxt = `意图：<b>${INTENT_NAME[it.i] || ''}</b>「${it.name}」${dm != null ? `，造成 <b>${dm}</b>${it.hits > 1 ? `×${it.hits}` : ''} 点伤害` : ''}`;
      }
    }
    const sts = Object.keys(e.st).filter((k) => STATUS[k]).map((k) => `<div>· ${statusInfo(k, e.st[k])}</div>`).join('');
    const k = overBy(e.el);
    const vn = variantNote(e.id, e.v);
    return `<div class="tip-title"><b>${enemyName(e)}</b><small><span class="el-txt el-${e.el}">${EL[e.el].name}</span>属 · ${TIER[d.tier || 'normal']}</small></div><div>${itTxt}</div>${sts}${k ? `<div class="tip-note">惧<span class="el-txt el-${k}">${EL[k].name}</span>：${EL[k].name}属攻击对其伤害+50%</div>` : ''}${vn ? `<div class="tip-note">${vn}</div>` : ''}<div class="tip-lore">${d.lore || ''}</div>`;
  }
  function onEnemyTap(e, U) {
    if (!e.alive || !myInput() || (busy && !selUid)) {
      if (e.alive) tip(U.fig, enemyTip(e));
      return;
    }
    if (pendingPotion != null) {
      if (busy) return;
      const i = pendingPotion;
      clearSel();
      act(() => c.usePotion(i, e.uid));
      return;
    }
    if (selUid) {
      const card = s.hand.find((x) => x.uid === selUid);
      if (card && c.needsTarget(card)) return tryPlay(card, e.uid);
    }
    tip(U.fig, enemyTip(e));
  }

  // ---------- 五行轮 ----------
  let W5 = null;
  function buildWheel() {
    const r = L.wheel.r;
    const S = r * 2 + 60;
    const c0 = S / 2;
    const pt = (el, rr = r) => {
      const a = (ANG[el] * Math.PI) / 180;
      return [c0 + Math.cos(a) * rr, c0 + Math.sin(a) * rr];
    };
    let svg = `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">`;
    svg += `<defs><radialGradient id="wg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fbf4e2" stop-opacity=".96"/><stop offset=".8" stop-color="#efe3c6" stop-opacity=".92"/><stop offset="1" stop-color="#e5d5b0" stop-opacity=".85"/></radialGradient>
      <marker id="wa" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;
    svg += `<circle cx="${c0}" cy="${c0}" r="${r + 26}" fill="url(#wg)" stroke="#1c1a17" stroke-opacity=".55" stroke-width="2"/>`;
    svg += `<circle cx="${c0}" cy="${c0}" r="${r + 21}" fill="none" stroke="#1c1a17" stroke-opacity=".18" stroke-width="1"/>`;
    // 相克五角星
    const star = ['wood', 'earth', 'water', 'fire', 'metal', 'wood'].map((e) => pt(e, r * 0.98).join(',')).join(' ');
    svg += `<polyline points="${star}" fill="none" stroke="#b5301f" stroke-opacity=".16" stroke-width="1.4" stroke-dasharray="3 4"/>`;
    // 相生弧
    for (const e of ELS) {
      const n = GEN[e];
      const a1 = ANG[e] + 17,
        a2 = ANG[n] + (ANG[n] < ANG[e] ? 360 : 0) - 17;
      const p1 = [c0 + Math.cos((a1 * Math.PI) / 180) * r, c0 + Math.sin((a1 * Math.PI) / 180) * r];
      const p2 = [c0 + Math.cos((a2 * Math.PI) / 180) * r, c0 + Math.sin((a2 * Math.PI) / 180) * r];
      svg += `<path class="arc arc-${e}" d="M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} A${r} ${r} 0 0 1 ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" fill="none" stroke="currentColor" stroke-width="3" marker-end="url(#wa)"/>`;
    }
    // 势 刻度
    for (let i = 0; i < 5; i++) {
      const a = ((-90 + i * 72) * Math.PI) / 180;
      svg += `<circle class="pip pip-${i}" cx="${(c0 + Math.cos(a) * r * 0.5).toFixed(1)}" cy="${(c0 + Math.sin(a) * r * 0.5).toFixed(1)}" r="${Math.max(4, r * 0.065)}"/>`;
    }
    for (const e of ELS) {
      const [x, y] = pt(e);
      svg += `<g class="node node-${e}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="halo" r="${r * 0.36}"/><circle class="disc" r="${r * 0.27}"/><text y="${r * 0.1}" font-size="${r * 0.3}">${EL[e].name}</text></g>`;
    }
    svg += `<text class="shi-l" x="${c0}" y="${c0 - r * 0.13}" font-size="${r * 0.17}">势</text><text class="shi-n" x="${c0}" y="${c0 + r * 0.24}" font-size="${r * 0.4}">0</text>`;
    svg += '</svg>';
    wheel.innerHTML = svg;
    W5 = { svg: wheel.querySelector('svg'), n: wheel.querySelector('.shi-n') };
    wheel.onclick = (e) => {
      e.stopPropagation();
      tip(wheel, `<div class="tip-title"><b>五行相生</b><small>势 ${s.chain.n}/5</small></div><div>木→火→土→金→水→木。顺着箭头出牌：打出的牌若被上一张牌所生，就触发牌上「木生」等效果，并攒一点<b>势</b>。不相生不扣势；「无」属性牌不影响相生链。</div><div style="margin-top:4px">势达到5时<b>五行归一</b>：+1灵力，抽1张牌，对所有敌人造成10点伤害。</div><div class="tip-note">相克：木克土、土克水、水克火、火克金、金克木，攻击克制属性的敌人伤害+50%。</div>`);
    };
    updateWheel();
  }
  function updateWheel(preview) {
    if (!W5) return;
    const ch0 = s.chain;
    const last = ch0.last;
    const next = last ? GEN[last] : null;
    for (const e of ELS) {
      const g = W5.svg.querySelector('.node-' + e);
      g.classList.toggle('on', e === last);
      g.classList.toggle('next', e === next);
      g.classList.toggle('pv', !!preview && preview.el === e);
      g.classList.toggle('pv-good', !!preview && preview.el === e && preview.sheng);
      W5.svg.querySelector('.arc-' + e).classList.toggle('hot', e === last);
    }
    for (let i = 0; i < 5; i++) W5.svg.querySelector('.pip-' + i).classList.toggle('on', i < ch0.n);
    W5.n.textContent = ch0.n;
    // 预览：这张牌相生的话，下一格势先亮起
    if (preview?.sheng && ch0.n < 5) W5.svg.querySelector('.pip-' + ch0.n).classList.add('pv');
    for (let i = 0; i < 5; i++) if (!(preview?.sheng && i === ch0.n)) W5.svg.querySelector('.pip-' + i).classList.remove('pv');
    wheel.classList.toggle('charged', ch0.n >= 4 || (ch0.n >= 3 && !!preview?.sheng));
  }
  function wheelPreviewFor(card) {
    if (!card) return updateWheel();
    const el = c.playEl(card);
    updateWheel({ el, sheng: c.wouldSheng(card) });
  }

  // ---------- 手牌 ----------
  function makeHandCard(card) {
    const el = cardEl(card, { c, cls: 'hand-card' });
    el.append(h('div.sheng-badge', { text: '生' }));
    el._card = card;
    el.addEventListener('pointerdown', (e) => onCardDown(e, card, el));
    el.addEventListener('click', (e) => e.stopPropagation());
    // 电脑上右键看详情（等同于长按）
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (drag?.moved) return;
      if (drag) {
        clearTimeout(drag.long);
        drag = null;
      }
      hideTip();
      inspectCard(card, { c, target: hoverTarget });
    });
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || drag || busy) return;
      hoverUid = card.uid;
      layoutHand();
      if (!selUid) wheelPreviewFor(card);
      sfx.hover();
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse' || hoverUid !== card.uid) return;
      hoverUid = null;
      layoutHand();
      if (!selUid) updateWheel();
    });
    handLayer.append(el);
    cards.set(card.uid, el);
    return el;
  }
  function slots(list) {
    const n = list.length;
    const cs = L.cs;
    const cw = 150 * cs;
    const x0 = L.handX0 + cw / 2,
      x1 = L.handX1 - cw / 2;
    const sp = n > 1 ? Math.min(cw * 0.92, (x1 - x0) / (n - 1)) : 0;
    const mid = (L.handX0 + L.handX1) / 2;
    const start = mid - (sp * (n - 1)) / 2;
    const cy = L.handTop + 106 * cs - 2;
    const focus = selUid || hoverUid;
    const fi = list.findIndex((c) => c.uid === focus);
    return list.map((card, i) => {
      const t = n > 1 ? i / (n - 1) - 0.5 : 0;
      let x = start + i * sp;
      let y = cy + t * t * (n > 5 ? 40 : 24);
      let r = t * Math.min(18, n * 2.4);
      let sc = cs;
      let z = 10 + i;
      if (queued && card.uid === queued.uid) y -= 34 * cs;
      if (fi >= 0) {
        if (i === fi) {
          sc = card.uid === selUid ? L.sel : Math.max(cs * 1.18, L.sel * 0.86);
          const hw = 75 * sc;
          x = clamp(x, hw + 4, L.W - hw - 4);
          y = L.H - 106 * sc - (L.P ? 14 : 10);
          r = 0;
          z = 200;
        } else {
          const push = Math.max(0, (150 * (card.uid === selUid ? L.sel : cs * 1.18) - sp) / 2) * 0.45;
          x += i < fi ? -push : push;
        }
      }
      return { x, y, r, s: sc, z };
    });
  }
  function layoutHand() {
    const list = s.hand.filter((c) => cards.has(c.uid) && !(drag && drag.uid === c.uid && drag.moved));
    const sl = slots(list);
    list.forEach((card, i) => {
      const el = cards.get(card.uid);
      if (el._busy) return;
      const p = sl[i];
      el.style.transform = T(p.x, p.y, p.r, p.s);
      el.style.zIndex = p.z;
      el._slot = p;
      const q = sl[i + 1];
      const cover = q && q.z > p.z ? p.x + 75 * p.s - (q.x - 75 * q.s) : 0;
      el.classList.toggle('ov', cover > 12);
    });
    updateCtip(list, sl);
  }
  // 释义框：竖屏放在选中牌上方（避开右侧的五行轮），横屏放在选中牌旁边
  let ctipKey = '';
  function updateCtip(list, sl) {
    const uid = drag?.moved ? null : selUid || hoverUid;
    const i = uid ? list.findIndex((c) => c.uid === uid) : -1;
    if (i < 0 || !myInput() || !settings.cardTip) return hideCtip();
    const card = list[i];
    const kws = keywordsOf(card).filter((k) => k.name !== '克制' && k.name !== '相生');
    const html = `<div class="ct-d">${cardDesc(card, c, { target: hoverTarget })}</div>${kws.map((k) => `<div class="ct-k"><b>${k.name}</b>${k.desc}</div>`).join('')}`;
    if (html !== ctipKey) {
      ctipKey = html;
      ctip.innerHTML = html;
    }
    const p = sl[i];
    const hw = 75 * p.s,
      cardTop = p.y - 106 * p.s,
      cardBot = p.y + 106 * p.s;
    let left, bottom, w;
    if (L.P) {
      const wl = L.wheel.x - L.wheel.r - 30; // 五行轮左缘
      w = Math.min(wl - 36, 470);
      left = clamp(p.x - w / 2, 20, wl - 16 - w);
      bottom = Math.min(cardTop, parseFloat(hint.style.top) || cardTop - 58) - 10;
    } else {
      w = stage.scale < 0.8 ? 330 : 300;
      left = p.x < L.W / 2 ? p.x + hw + 14 : p.x - hw - 14 - w;
      bottom = cardBot;
    }
    ctip.style.width = w + 'px';
    // 不压住妖兽和血条：放不下时只留描述，略去词条解释
    let floor = L.top;
    for (const e of s.enemies) {
      const U = e.alive && units.get(e.uid);
      if (!U) continue;
      const r = rectOf(U.el);
      if (r.x + r.w > left && r.x < left + w) floor = Math.max(floor, r.y + r.h);
    }
    ctip.classList.remove('brief');
    if (bottom - ctip.offsetHeight < floor + 6) ctip.classList.add('brief');
    ctip.style.left = Math.round(left) + 'px';
    ctip.style.top = Math.round(Math.max(L.top + 8, bottom - ctip.offsetHeight)) + 'px';
    ctip.classList.add('show');
  }
  function hideCtip() {
    ctip.classList.remove('show');
  }
  function slotOf(uid) {
    const list = s.hand.filter((c) => cards.has(c.uid));
    const i = list.findIndex((c) => c.uid === uid);
    return slots(list)[i];
  }
  function targetFor(card) {
    if (card.uid === selUid || (drag && drag.uid === card.uid)) return hoverTarget;
    return null;
  }
  function refreshHand() {
    const canAct = myInput();
    for (const card of s.hand) {
      const el = cards.get(card.uid);
      if (!el || el._busy) continue;
      refreshCard(el, card, c, targetFor(card));
      const ok = canAct && canPlaySoon(card).ok;
      el.classList.toggle('playable', ok);
      el.classList.toggle('unplayable', canAct && !ok);
      el.classList.toggle('will-sheng', canAct && isEl(c.playEl(card)) && c.wouldSheng(card));
      el.classList.toggle('selected', card.uid === selUid);
    }
  }
  function syncHand() {
    const inHand = new Set(s.hand.map((c) => c.uid));
    for (const [uid, el] of cards) {
      if (!inHand.has(uid) && !el._busy) {
        el.remove();
        cards.delete(uid);
      }
    }
    for (const card of s.hand) if (!cards.has(card.uid)) makeHandCard(card);
    if (selUid && !inHand.has(selUid)) clearSel(true);
    refreshHand();
    layoutHand();
  }

  // ---------- 交互 ----------
  function onCardDown(e, card, el) {
    if (e.button > 0) return;
    e.stopPropagation();
    hideTip();
    const st = toStage(e.clientX, e.clientY);
    drag = { uid: card.uid, card, el, sx: st.x, sy: st.y, x: st.x, y: st.y, moved: false, aim: false, t: Date.now(), id: e.pointerId };
    drag.long = setTimeout(() => {
      if (drag && !drag.moved && drag.uid === card.uid) {
        const d = drag;
        drag = null;
        d.cancelled = true;
        haptic(15);
        inspectCard(card, { c, target: hoverTarget });
      }
    }, 460);
    try {
      el.setPointerCapture(e.pointerId);
    } catch (err) {}
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const st = toStage(e.clientX, e.clientY);
    drag.x = st.x;
    drag.y = st.y;
    if (!drag.moved && Math.hypot(st.x - drag.sx, st.y - drag.sy) > 12) {
      if (!myInput()) return;
      drag.moved = true;
      clearTimeout(drag.long);
      selUid = null;
      hoverUid = null;
      drag.el.classList.add('dragging');
      drag.el.style.zIndex = 400;
      wheelPreviewFor(drag.card);
      layoutHand();
      sfx.click();
      updatePreview();
    }
    if (!drag.moved) return;
    const needT = c.needsTarget(drag.card) && c.alive().length > 0;
    const aimLine = L.handTop - 20;
    if (needT && st.y < aimLine) {
      if (!drag.aim) {
        drag.aim = true;
        setTargeting(true);
      }
      const ax = clamp(drag.sx, 90, L.W - 90),
        ay = L.handTop - 40;
      drag.el.style.transform = T(ax, ay, 0, L.cs * 1.1);
      arrow.show(ax, ay - 106 * L.cs * 1.1 + 10, st.x, st.y);
      const t = enemyAt(st.x, st.y);
      setHoverTarget(t);
    } else {
      if (drag.aim) {
        drag.aim = false;
        arrow.hide();
        setHoverTarget(null);
        setTargeting(false);
      }
      const willPlay = !needT && st.y < L.handTop - 30;
      drag.el.style.transform = T(st.x, st.y - 40, 0, L.cs * (willPlay ? 1.12 : 1.05));
      drag.el.classList.toggle('will-play', willPlay);
    }
  }
  function endDragListeners(el) {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
  }
  function onUp(e) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    endDragListeners(d.el);
    clearTimeout(d.long);
    drag = null;
    d.el.classList.remove('dragging', 'will-play');
    arrow.hide();
    if (d.cancelled) return;
    if (!d.moved) {
      // 点按
      onCardTap(d.card);
      return;
    }
    const st = toStage(e.clientX, e.clientY);
    const needT = c.needsTarget(d.card);
    let played = false;
    if (needT && d.aim) {
      const t = enemyAt(st.x, st.y);
      setTargeting(false);
      if (t) played = tryPlay(d.card, t.uid);
    } else if (!needT && st.y < L.handTop - 30) played = tryPlay(d.card, null);
    setHoverTarget(null);
    if (!played) {
      updateWheel();
      layoutHand();
      refreshHand();
      updatePreview();
    }
  }
  function onCancel(e) {
    const d = drag;
    if (!d) return;
    endDragListeners(d.el);
    clearTimeout(d.long);
    drag = null;
    d.el.classList.remove('dragging', 'will-play');
    arrow.hide();
    setTargeting(false);
    setHoverTarget(null);
    layoutHand();
  }
  // 本方回合内（含出牌动画进行中）都接受操作；动画中的操作先预约，动画一结束立即执行
  function myInput() {
    return !ending && !s.over && (s.phase === 'player' || (busy && s.phase === 'playing'));
  }
  function canPlaySoon(card) {
    if (s.phase !== 'playing') return c.canPlay(card);
    s.phase = 'player';
    try {
      return c.canPlay(card);
    } finally {
      s.phase = 'playing';
    }
  }
  function onCardTap(card) {
    if (!myInput()) return; // 妖兽回合点按无效（长按仍可查看）
    pendingPotion = null;
    const needT = c.needsTarget(card) && c.alive().length > 1;
    if (selUid === card.uid) {
      if (needT) return clearSel(); // 提示语「再点此牌取消」
      tryPlay(card, null);
      return;
    }
    selUid = card.uid;
    sfx.click();
    haptic(8);
    const cp = canPlaySoon(card);
    setTargeting(needT && cp.ok, needT ? '点击妖兽以施放 · 再点此牌取消' : '再点一次打出');
    if (!needT) showHint(cp.ok ? '再点一次打出 · 或向上拖动' : cp.why);
    setHoverTarget(null);
    wheelPreviewFor(card);
    showCounters(card);
    refreshHand();
    layoutHand();
    updatePreview();
  }
  function clearSel(silent) {
    selUid = null;
    pendingPotion = null;
    setTargeting(false);
    setHoverTarget(null);
    showCounters(null);
    showHint('');
    clearPreview();
    if (!silent) {
      updateWheel();
      refreshHand();
      layoutHand();
    }
  }
  function tryPlay(card, targetUid) {
    const cp = canPlaySoon(card);
    if (!cp.ok) {
      if (cp.why) toast(cp.why, 1200);
      sfx.error();
      const el = cards.get(card.uid);
      if (el) el.animate([{ translate: '0 0' }, { translate: '-8px 0' }, { translate: '8px 0' }, { translate: '0 0' }], { duration: 220 });
      return false;
    }
    if (c.needsTarget(card) && !targetUid) {
      const al = c.alive();
      if (al.length === 1) targetUid = al[0].uid;
      else {
        selUid = card.uid;
        setTargeting(true, '点击妖兽以施放');
        refreshHand();
        layoutHand();
        return false;
      }
    }
    selUid = null;
    hoverUid = null;
    setTargeting(false);
    setHoverTarget(null);
    showCounters(null);
    showHint('');
    clearPreview();
    if (busy) {
      queue({ uid: card.uid, target: targetUid });
      return true;
    }
    act(() => c.playCard(card.uid, targetUid));
    return true;
  }
  // ---------- 预约 ----------
  function queue(q) {
    clearQueue();
    queued = q;
    if (q.uid) cards.get(q.uid)?.classList.add('queued');
    else endBtn.classList.add('queued');
    sfx.click();
    haptic(6);
    refreshHand();
    layoutHand();
  }
  function clearQueue() {
    if (queued?.uid) cards.get(queued.uid)?.classList.remove('queued');
    endBtn.classList.remove('queued');
    queued = null;
  }
  function runQueued() {
    const q = queued;
    if (!q) return;
    clearQueue();
    if (s.phase !== 'player' || s.over || document.querySelector('.coach')) return layoutHand();
    if (q.end) return endTurnNow();
    const card = s.hand.find((x) => x.uid === q.uid);
    if (!card) return layoutHand();
    let t = q.target;
    if (t && !c.enemyBy(t)?.alive) t = null;
    // 预约的目标已经倒下：重新选中这张牌，等待新目标
    if (c.needsTarget(card) && !t && c.alive().length > 1) return onCardTap(card);
    if (!tryPlay(card, t)) layoutHand();
  }

  // ---------- 出牌预演：在克隆的战斗状态上静默打出这张牌，精确显示结果（含相生、法宝、多段） ----------
  let pvTok = 0;
  function clearPreview() {
    pvTok++;
    showPreview(null);
  }
  async function simulate(card, targetUid) {
    const run2 = JSON.parse(JSON.stringify(run));
    const c2 = new Combat(run2, run2.combat, NOFX);
    await c2.playCard(card.uid, targetUid);
    return c2.s;
  }
  const after = (s2, uid) => {
    const u = uid === 'p' ? s2.p : s2.enemies.find((e) => e.uid === uid);
    return u ? { hp: u.hp, block: u.block, alive: uid === 'p' ? true : u.alive } : null;
  };
  async function updatePreview() {
    const tok = ++pvTok;
    const uid = drag?.moved ? drag.uid : selUid;
    const card = uid && s.hand.find((x) => x.uid === uid);
    if (!card || busy || s.phase !== 'player' || !c.canPlay(card).ok) return showPreview(null);
    const al = c.alive();
    const needT = c.needsTarget(card);
    const res = new Map();
    try {
      if (needT && al.length > 1 && !hoverTarget) {
        // 还没选目标：每只妖兽各算一次「如果打它」
        for (const e of al) {
          const s2 = await simulate(card, e.uid);
          if (tok !== pvTok) return;
          res.set(e.uid, after(s2, e.uid));
        }
      } else {
        const s2 = await simulate(card, needT ? (hoverTarget || al[0])?.uid : null);
        if (tok !== pvTok) return;
        for (const u of [s.p, ...al]) res.set(u.uid, after(s2, u.uid));
      }
    } catch (err) {
      return showPreview(null);
    }
    if (tok === pvTok) showPreview(res);
  }
  function showPreview(res) {
    for (const [uid, U] of units) {
      const u = U.u;
      const a = res?.get(uid);
      let gl = 0,
        gw = 0,
        html = '',
        lethal = false;
      if (a && (u.isP || u.alive)) {
        const hp0 = Math.max(0, u.hp),
          hp1 = Math.max(0, a.hp);
        const dHp = hp0 - hp1;
        if (dHp > 0) {
          gl = (hp1 / u.maxHp) * 100;
          gw = (dHp / u.maxHp) * 100;
        }
        if (u.isP) {
          const gain = a.block - u.block;
          if (gain > 0) html += `<span class="blk">护体+${gain}</span>`;
          if (dHp > 0) html += `<span class="dmg">-${dHp}</span>`;
          else if (dHp < 0) html += `<span class="heal">+${-dHp}</span>`;
        } else {
          lethal = !a.alive || a.hp <= 0;
          const broke = u.block - Math.max(0, a.block);
          if (!lethal && dHp > 0) html = `<span class="dmg">-${dHp}</span>`;
          else if (!lethal && broke > 0) html = `<span class="blk">破甲${broke}</span>`;
        }
      }
      U.ghost.style.left = gl + '%';
      U.ghost.style.width = gw + '%';
      if (U.pv._h !== html) {
        U.pv._h = html;
        U.pv.innerHTML = html;
        U.pv.classList.toggle('show', !!html);
      }
      U.el.classList.toggle('lethal', lethal);
    }
  }

  // ---------- 台词 ----------
  const lastLine = new Map();
  function say(U, text, o = {}) {
    if (!U || !text || destroyed) return;
    const b = h('div.bark' + (o.foe ? '.foe' : ''), { text });
    // 主角的话在头顶；妖兽的话在血条下方（首领体型大、头顶贴着顶栏）
    const ty = o.foe ? '0%' : '-100%';
    b.style.left = clamp(U.x, 200, L.W - 200) + 'px';
    b.style.top = (o.foe ? U.y + U.size * 0.5 + 64 : Math.max(120, U.y - U.size * 0.62 - 26)) + 'px';
    root.append(b);
    const dur = o.dur || 2300 + text.length * 70;
    b.animate(
      [
        { opacity: 0, transform: `translate(-50%,${ty}) translateY(10px) scale(.85)` },
        { opacity: 1, transform: `translate(-50%,${ty}) scale(1)`, offset: 0.08 },
        { opacity: 1, transform: `translate(-50%,${ty}) scale(1)`, offset: 0.88 },
        { opacity: 0, transform: `translate(-50%,${ty}) translateY(-8px)` },
      ],
      { duration: dur, easing: 'ease-out', fill: 'forwards' },
    ).finished.then(() => b.remove(), () => b.remove());
  }
  function pickLine(key, lines) {
    let i = Math.floor(Math.random() * lines.length);
    if (lines.length > 1 && i === lastLine.get(key)) i = (i + 1) % lines.length;
    lastLine.set(key, i);
    return lines[i];
  }
  // 主角说一句：force 无视节流（关键时刻），否则至少间隔 8 秒并按概率
  function bark(kind, chance = 1, force = false) {
    const lines = BARKS[run.char]?.[kind];
    if (!lines?.length || destroyed) return;
    const now = Date.now();
    if (!force && (now - moment.last < 8000 || Math.random() > chance)) return;
    moment.last = now;
    say(units.get('p'), pickLine(run.char + kind, lines));
  }

  function enemyAt(x, y) {
    let best = null;
    for (const e of c.alive()) {
      const U = units.get(e.uid);
      if (!U) continue;
      const r = U.size * 0.62 + 16;
      const dx = x - U.x,
        dy = y - (U.y - 10);
      if (Math.abs(dx) < r && dy > -r - 40 && dy < r + 60) {
        const dist = Math.hypot(dx, dy);
        if (!best || dist < best.d) best = { e, d: dist };
      }
    }
    return best?.e || null;
  }
  function setTargeting(on, text) {
    root.classList.toggle('targeting', !!on);
    for (const e of c.alive()) units.get(e.uid)?.el.classList.toggle('targetable', !!on);
    if (text !== undefined) showHint(on ? text : '');
  }
  function setHoverTarget(t) {
    if (hoverTarget === t) return;
    hoverTarget = t;
    for (const [uid, U] of units) U.el.classList.toggle('aimed', !!t && uid === t.uid);
    if (t) sfx.hover();
    const uid = drag?.uid || selUid;
    const card = uid && s.hand.find((x) => x.uid === uid);
    const el = card && cards.get(card.uid);
    if (el) refreshCard(el, card, c, t);
    if (selUid) layoutHand();
  }
  function showCounters(card) {
    const el = card ? c.playEl(card) : null;
    const isAtk = card && CARDS[card.id].type === 'atk';
    for (const e of s.enemies) {
      const U = units.get(e.uid);
      if (U) U.el.classList.toggle('countered', !!(isAtk && isEl(el) && e.alive && OVER[el] === e.el));
    }
  }
  let hintT = null;
  function showHint(text) {
    clearTimeout(hintT);
    hint.textContent = text || '';
    hint.classList.toggle('show', !!text);
  }
  root.addEventListener('click', () => {
    if (selUid || pendingPotion != null) {
      clearSel();
    }
  });

  // 丹药
  function potionClick(i) {
    if (busy || s.phase !== 'player') return;
    const id = run.potions[i];
    if (!id) return;
    const d = POTIONS[id];
    const can = c.canUsePotion(i);
    modal({
      body: h('div.modal-body.center', { html: potionHtml(id) }),
      buttons: [
        { label: '丢弃', danger: true, onClick: () => { run.potions[i] = null; persistRun(); tb.update(); } },
        { label: '服用', primary: true, disabled: !can, onClick: () => usePotion(i, d) },
      ],
    });
  }
  function usePotion(i, d) {
    if (d.target === 'enemy' && c.alive().length > 1) {
      selUid = null;
      pendingPotion = i;
      setTargeting(true, `选择「${d.name}」的目标`);
      refreshHand();
      layoutHand();
      return;
    }
    act(() => c.usePotion(i, null));
  }

  // 结束回合
  endBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!myInput()) return;
    clearSel();
    if (busy) return queue({ end: true });
    endTurnNow();
  });
  async function endTurnNow() {
    if (busy || s.phase !== 'player') return;
    if (settings.confirmEnd && s.hand.some((x) => c.canPlay(x).ok)) {
      if (!(await confirmBox('还有可以打出的牌，确定结束回合？', '结束回合'))) return;
    }
    sfx.click();
    act(() => c.endTurn());
  }

  // 妖兽回合点按任意处：本回合剩余动画加速
  const ff = h('div.cb-ff', { text: '快进 »' });
  root.append(ff);
  root.addEventListener(
    'pointerdown',
    () => {
      if (busy && !ending && (s.phase === 'enemy' || s.phase === 'turnEnd') && getBoost() === 1) {
        setBoost(2.6);
        ff.classList.add('show');
      }
    },
    true,
  );
  function endBoost() {
    setBoost(1);
    ff.classList.remove('show');
  }

  // 牌堆
  function pileBtn(kind, title, icon) {
    const el = h('button.cb-pile.p-' + kind, { html: `${icon}<b>0</b>`, title });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      const list = kind === 'draw' ? s.draw.slice() : kind === 'discard' ? s.discard.slice() : s.exhaust.slice();
      deckView({ title, cards: list, sort: kind === 'draw' ? 'type' : 'deck' });
    });
    return { el, n: el.querySelector('b') };
  }
  function bumpPile(kind) {
    const el = kind === 'draw' ? pDraw.el : kind === 'exhaust' ? pExh.el : pDisc.el;
    el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 220 });
  }

  // 键盘
  function onKey(e) {
    if (destroyed || document.querySelector('.modal-back, .deckview, .choice-back, .inspect')) return;
    if (busy && !myInput()) return;
    const k = e.key.toLowerCase();
    if (k === 'e') return endBtn.click();
    if (k === 'escape') return clearSel();
    const n = k === '0' ? 10 : parseInt(k, 10);
    if (n >= 1 && n <= 10 && s.hand[n - 1]) return onCardTap(s.hand[n - 1]);
    if ((k === 'enter' || k === ' ') && selUid) {
      e.preventDefault();
      const card = s.hand.find((x) => x.uid === selUid);
      if (card) tryPlay(card, hoverTarget?.uid);
    }
    if ((k === 'arrowleft' || k === 'arrowright') && s.hand.length) {
      const i = s.hand.findIndex((x) => x.uid === selUid);
      const j = i < 0 ? 0 : (i + (k === 'arrowleft' ? -1 : 1) + s.hand.length) % s.hand.length;
      onCardTap(s.hand[j]);
    }
  }
  addEventListener('keydown', onKey);

  // ---------- 同步 ----------
  function syncAll() {
    if (destroyed) return;
    for (const u of [s.p, ...s.enemies]) {
      let U = units.get(u.uid);
      if (!U) {
        if (!u.isP && !u.alive) continue;
        U = makeUnit(u);
        layoutUnits(false);
      }
      updateUnit(U);
    }
    energy.innerHTML = `<b>${s.p.energy}</b><small>/${c.maxEnergy()}</small>`;
    energy.classList.toggle('empty', s.p.energy === 0);
    pDraw.n.textContent = s.draw.length;
    pDisc.n.textContent = s.discard.length;
    pExh.n.textContent = s.exhaust.length;
    pExh.el.classList.toggle('hide', !s.exhaust.length);
    const myTurn = s.phase === 'player' && !s.over;
    endBtn.disabled = !(myTurn || myInput());
    endBtn.classList.toggle('enemy', s.phase === 'enemy' || s.phase === 'turnEnd');
    endBtn.querySelector('span').textContent = s.phase === 'enemy' || s.phase === 'turnEnd' ? '妖兽回合' : '结束回合';
    endBtn.classList.toggle('nudge', myTurn && !busy && !s.hand.some((x) => c.canPlay(x).ok));
    if (!drag) updateWheel(selUid ? (() => { const cd = s.hand.find((x) => x.uid === selUid); return cd ? { el: c.playEl(cd), sheng: c.wouldSheng(cd) } : null; })() : null);
    syncHand();
    tb.update();
  }

  async function act(fn) {
    if (busy || s.over || ending) return;
    busy = true;
    root.classList.add('busy');
    refreshHand();
    try {
      await fn();
    } catch (err) {
      console.error(err);
      toast('出错了：' + err.message, 2600);
      if (s.phase === 'playing') s.phase = 'player';
    }
    busy = false;
    root.classList.remove('busy');
    if (destroyed) return;
    if (s.over) {
      clearQueue();
      return onOver();
    }
    persistRun();
    syncAll();
    maybeCoach();
    if (queued) runQueued();
    else if (selUid) updatePreview();
  }

  async function onOver() {
    if (ending) return;
    ending = true;
    busy = true;
    endBoost();
    clearPreview();
    syncAll();
    await c.finish();
    const res = s.result;
    if (metaDirty) {
      metaDirty = false;
      persistMeta();
    }
    if (res === 'win') {
      sfx.victory();
      await stamp('胜', '#b5301f');
      if (s.kind !== 'normal') await wait(900); // 留时间读完首领遗言与主角的话
    } else if (res === 'lose') {
      music(null);
      bark('lose', 1, true);
      await wait(1700);
      sfx.defeat();
      await stamp('败', '#1c1a17');
    } else {
      await wait(300);
    }
    afterCombat(run);
    persistRun();
    if (!destroyed) toRun({ slow: true });
  }
  async function stamp(ch1, color) {
    const el = h('div.cb-stamp', { text: ch1, style: { '--sc': color } });
    root.append(el);
    await anim(el, [{ transform: 'translate(-50%,-50%) scale(2.6) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.92) rotate(-8deg)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.3,.1,.3,1)' });
    sfx.stamp();
    FX.shake(10, 260);
    FX.inkSplash(L.W / 2, L.H * 0.42, color === '#1c1a17' ? 'rgba(28,26,23,.75)' : 'rgba(181,48,31,.7)', 30);
    await wait(950);
  }

  let coachDone = false;
  function maybeCoach() {
    if (coachDone || meta.tutorialDone || !settings.tutorial || s.phase !== 'player' || s.turn !== 1) return;
    coachDone = true;
    const steps = [
      { el: handLayer, rect: { x: L.handX0, y: L.handTop - 10, w: L.handX1 - L.handX0, h: L.H - L.handTop + 10 }, text: '这是你的手牌。<b>点按</b>一张牌放大查看，<b>再点一次</b>即可打出；也可以直接<b>向上拖动</b>打出。攻击牌要拖到妖兽身上，或点牌后再点妖兽。<br><span class="dim">长按任意牌可查看详细说明。</span>' },
      { el: energy, text: '这是<b>灵力</b>。牌左上角的数字是它的消耗，灵力每回合回满。' },
      { el: wheel, text: '<b>五行相生</b>是本作的核心：木→火→土→金→水→木。<br>顺着箭头出牌——打出的牌被上一张所生，就会触发牌上<b class="gold">「木生」「火生」</b>等效果，并攒一点<b>势</b>（不相生也不扣）。手牌上方的金色「生」字表示这张牌接得上。<br>势攒满5点即「<b>五行归一</b>」：+1灵力、抽1张牌、对所有妖兽造成10点伤害。' },
      { el: field.querySelector('.unit.enemy .u-intent') || field, text: '妖兽头顶的图标是它下一步的<b>意图</b>，数字是将要造成的伤害。<br>它身上的圆印是它的<b>五行属性</b>：用克制它的属性攻击（木克土、土克水、水克火、火克金、金克木），伤害<b>+50%</b>。' },
      { el: endBtn, text: '出完牌后点这里<b>结束回合</b>。护体会在你下个回合开始时清零。<br>祝你武运昌隆！' },
    ];
    coach(steps).then(() => {
      meta.tutorialDone = true;
      persistMeta();
    });
  }

  // ---------- fx 接口 ----------
  const fx = {
    sync() {
      if (!destroyed) syncAll();
    },
    async combatIntro() {
      layoutUnits(false);
      syncAll();
      const es = s.enemies.map((e) => units.get(e.uid)).filter(Boolean);
      es.forEach((U, i) => {
        U.el.animate([{ opacity: 0, filter: 'blur(8px)', transform: 'scale(.85)' }, { opacity: 1, filter: 'blur(0)', transform: 'scale(1)' }], { duration: 520 / spd(), delay: (i * 110) / spd(), easing: 'ease-out', fill: 'backwards' });
      });
      const P = units.get('p');
      P?.el.animate([{ opacity: 0, transform: 'translateX(-40px)' }, { opacity: 1, transform: 'none' }], { duration: 420 / spd(), easing: 'ease-out' });
      if (s.kind === 'boss' || s.kind === 'elite') {
        const e = s.enemies[0];
        const d = ENEMIES[e.id];
        sfx.gong();
        await bigTitle(enemyName(e), s.kind === 'boss' ? `首领 · ${ACTS[run.act].name}之主` : e.v ? `大妖 · ${variantNote(e.id, e.v)}` : '大妖', s.kind === 'boss' ? d.lore : '');
        const line = BOSS_LINES[e.id]?.intro;
        if (line) {
          say(units.get(e.uid), line, { foe: true });
          await wait(1100);
        }
        setTimeout(() => bark(s.kind, 1, true), line ? 2300 : 0); // 等首领说完再回话
      } else {
        if (s.turn <= 1) setTimeout(() => bark('start', 0.35, true), 300);
        await wait(420);
      }
    },
    async banner(side, turn) {
      if (side === 'player') endBoost();
      if (side === 'player') sfx.turn();
      else sfx.enemyTurn();
      banner.className = 'cb-banner show ' + side;
      banner.innerHTML = side === 'player' ? `<b>第${cnNum(turn)}回合</b><small>你的回合</small>` : '<b>妖兽回合</b>';
      await anim(banner, [{ opacity: 0, transform: 'translate(-50%,-50%) scaleX(.3)' }, { opacity: 1, transform: 'translate(-50%,-50%) scaleX(1)', offset: 0.25 }, { opacity: 1, transform: 'translate(-50%,-50%) scaleX(1)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-50%) scaleX(1.05)' }], { duration: side === 'player' ? 820 : 640, easing: 'ease-out' });
      banner.className = 'cb-banner';
    },
    async draw(batch, o = {}) {
      const from = o.from === 'discard' ? L.discard : o.from === 'exhaust' ? L.exhaust : L.draw;
      const made = [];
      for (const card of batch) {
        let el = cards.get(card.uid);
        if (!el) el = makeHandCard(card);
        made.push(el);
      }
      refreshHand();
      layoutHand();
      made.forEach((el, i) => {
        const p = el._slot || { x: L.W / 2, y: L.handTop + 120, r: 0, s: L.cs };
        el.animate([{ transform: T(from.x, from.y, -30, 0.22), opacity: 0.2 }, { transform: T(p.x, p.y, p.r, p.s), opacity: 1 }], { duration: 300 / spd(), delay: (i * 75) / spd(), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
        setTimeout(() => sfx.draw(), (i * 75) / spd());
      });
      pDraw.n.textContent = s.draw.length;
      await wait(220 + batch.length * 75);
    },
    async shuffle() {
      sfx.shuffle();
      for (let i = 0; i < 5; i++) {
        const b = h('div.card-back');
        handLayer.append(b);
        anim(b, [{ transform: T(L.discard.x, L.discard.y, 10, 0.3) }, { transform: T((L.discard.x + L.draw.x) / 2, Math.min(L.discard.y, L.draw.y) - 140, -180, 0.45), offset: 0.5 }, { transform: T(L.draw.x, L.draw.y, -360, 0.3) }], { duration: 420, delay: i * 50, easing: 'ease-in-out' }).then(() => b.remove());
      }
      pDisc.n.textContent = 0;
      await wait(520);
      pDraw.n.textContent = s.draw.length;
      bumpPile('draw');
    },
    async playCard(card, target, chn) {
      selUid = null;
      hoverUid = null;
      hideCtip();
      showCounters(null);
      showHint('');
      let el = cards.get(card.uid);
      if (!el) el = makeHandCard(card);
      el._busy = true;
      el.classList.remove('selected', 'playable', 'unplayable', 'will-sheng', 'dragging');
      el.classList.add('played');
      el.style.zIndex = 300;
      refreshCard(el, card, c, target);
      lastSrc = CARDS[card.id].name;
      sfx.card(chn.el);
      haptic(10);
      el.style.transform = T(L.play.x, L.play.y, 0, L.playS);
      layoutHand();
      updateWheel();
      energy.innerHTML = `<b>${s.p.energy}</b><small>/${c.maxEnergy()}</small>`;
      if (chn.sheng) {
        const node = W5?.svg.querySelector('.node-' + chn.el);
        node?.classList.add('pop');
        setTimeout(() => node?.classList.remove('pop'), 500);
        sfx.sheng(chn.el, chn.n);
        const wr = rectOf(wheel);
        FX.floatText(wr.cx, wr.y + 8, chn.n >= 5 ? '势满 · 五行归一' : `相生 · 势${chn.n}/5`, 'sheng', { dx: 0 });
        FX.ring(wr.cx, wr.cy, EL[chn.el].glow, L.wheel.r * 1.6, 5, 0.6);
        el.classList.add('sheng-on');
      }
      await wait(260);
    },
    async sheng(card) {
      const el = cards.get(card.uid);
      if (el) {
        el.classList.add('sheng-on');
        const r = rectOf(el);
        FX.sparkleUp(r.cx, r.cy + 30, ['#ffe08a', '#ffc94a', '#fff6d6'], 18);
      }
      await wait(180);
    },
    async cardGone(card, dest) {
      let el = cards.get(card.uid);
      cards.delete(card.uid);
      if (!el) {
        // 不在手中的牌（如牌堆中被消耗）：显示一张幻影
        el = cardEl(card, {});
        handLayer.append(el);
        const from = s.draw.includes(card) ? L.draw : L.discard;
        el.style.transform = T(L.play.x, L.play.y, 0, 0.9);
        el.animate([{ transform: T(from.x, from.y, 0, 0.3), opacity: 0 }, { transform: T(L.play.x, L.play.y, 0, 0.9), opacity: 1 }], { duration: 240 });
        await wait(260);
      }
      el._busy = true;
      el.classList.remove('hand-card', 'playable', 'will-sheng', 'selected');
      const cur = el.style.transform;
      if (dest === 'discard') {
        await anim(el, [{ transform: cur }, { transform: T(L.discard.x, L.discard.y, 30, 0.2), opacity: 0.6 }], { duration: 260, easing: 'cubic-bezier(.5,0,.7,.4)' });
        bumpPile('discard');
      } else if (dest === 'exhaust') {
        const r = rectOf(el);
        FX.burst(r.cx, r.cy, { count: 26, color: ['rgba(40,34,28,.8)', 'rgba(120,100,80,.6)', '#ff8a4a'], shape: 'ink', speed: [0.5, 3], grav: -0.06, life: [0.5, 1], size: [4, 10] });
        await anim(el, [{ transform: cur, filter: 'none', opacity: 1 }, { transform: cur + ' translateY(-30px)', filter: 'grayscale(1) brightness(.4) blur(4px)', opacity: 0 }], { duration: 420, easing: 'ease-in' });
        bumpPile('exhaust');
      } else {
        const P = units.get('p');
        FX.glow(P.x, P.y, 'rgba(255,215,120,.6)', 140, 0.6);
        await anim(el, [{ transform: cur, opacity: 1 }, { transform: T(P.x, P.y, 0, 0.3), opacity: 0, filter: 'brightness(2) blur(3px)' }], { duration: 380, easing: 'ease-in' });
        FX.sparkleUp(P.x, P.y, ['#ffe08a', '#fff2c4'], 20);
        sfx.buff();
      }
      el.remove();
      pDisc.n.textContent = s.discard.length;
      pExh.n.textContent = s.exhaust.length;
      pExh.el.classList.toggle('hide', !s.exhaust.length);
    },
    async discardHand(toDiscard, toExhaust) {
      const all = [...toDiscard.map((c) => [c, 'd']), ...toExhaust.map((c) => [c, 'x'])];
      selUid = null;
      hoverUid = null;
      all.forEach(([card, k], i) => {
        const el = cards.get(card.uid);
        if (!el) return;
        cards.delete(card.uid);
        el._busy = true;
        const cur = el.style.transform;
        if (k === 'd') anim(el, [{ transform: cur }, { transform: T(L.discard.x, L.discard.y, 40, 0.2), opacity: 0.5 }], { duration: 300, delay: i * 45, easing: 'ease-in' }).then(() => el.remove());
        else anim(el, [{ transform: cur, opacity: 1 }, { transform: cur + ' translateY(-30px)', opacity: 0, filter: 'grayscale(1) blur(4px)' }], { duration: 380, delay: i * 45 }).then(() => el.remove());
      });
      if (all.length) sfx.shuffle();
      await wait(all.length ? 300 + all.length * 45 : 60);
      pDisc.n.textContent = s.discard.length;
      layoutHand();
    },
    async addCards(made) {
      const n = made.length;
      const els = [];
      for (let i = 0; i < n; i++) {
        const [card, where] = made[i];
        const off = (i - (n - 1) / 2) * 70;
        let el;
        if (where === 'hand') {
          el = makeHandCard(card);
          el._busy = true;
        } else {
          el = cardEl(card, {});
          handLayer.append(el);
        }
        els.push(el);
        el.style.zIndex = 320 + i;
        el.style.transform = T(L.play.x + off, L.play.y, 0, 0.95);
        el.animate([{ transform: T(L.play.x + off, L.play.y, 0, 0.3), opacity: 0 }, { transform: T(L.play.x + off, L.play.y, 0, 0.95), opacity: 1 }], { duration: 200 / spd() });
      }
      sfx.draw();
      await wait(420);
      const ps = [];
      for (let i = 0; i < n; i++) {
        const [card, where] = made[i];
        const el = els[i];
        if (!el) continue;
        const cur = el.style.transform;
        if (where === 'hand') {
          el._busy = false;
          layoutHand();
          const p = el._slot;
          if (p) {
            el.animate([{ transform: cur }, { transform: T(p.x, p.y, p.r, p.s) }], { duration: 260 / spd(), easing: 'ease-out' });
          }
        } else {
          const to = where === 'draw' ? L.draw : L.discard;
          ps.push(anim(el, [{ transform: cur }, { transform: T(to.x, to.y, 20, 0.2), opacity: 0.4 }], { duration: 300, easing: 'ease-in' }).then(() => (el.remove(), bumpPile(where))));
        }
      }
      refreshHand();
      layoutHand();
      await Promise.all(ps);
      pDraw.n.textContent = s.draw.length;
      pDisc.n.textContent = s.discard.length;
    },
    async hit(tgt, i) {
      const U = units.get(tgt.uid);
      if (!U) return;
      const { x, y } = figCenter(U);
      const power = i.loss || i.dmg || 0;
      const strike = !tgt.isP && !i.burn && !i.self && i.loss > 0;
      // 顿帧：重击与斩杀前目标泛白定格一瞬，打击才有分量
      if (strike && (tgt.hp <= 0 || i.loss >= 20)) {
        U.fig.style.filter = 'brightness(1.9) saturate(.3)';
        haptic(tgt.hp <= 0 ? 30 : 18);
        await wait(tgt.hp <= 0 ? 90 : 60);
        U.fig.style.filter = '';
      }
      if (strike) {
        const src = i.sword ? '飞剑' : i.unity ? '五行归一' : lastSrc || '一击';
        if (i.loss > (run.stats.maxHit || 0)) {
          run.stats.maxHit = i.loss;
          run.stats.maxHitBy = src;
        }
        if (i.loss >= 20 && i.loss > (meta.totals.maxHit || 0)) {
          meta.totals.maxHit = i.loss;
          metaDirty = true;
          if (!moment.rec) {
            moment.rec = true;
            setTimeout(() => FX.floatText(x, y - U.size * 0.5, '新纪录', 'record', { dx: 0, dur: 1500 }), 160 / spd());
          }
        }
        if (i.loss >= 25 && !moment.big) {
          moment.big = true;
          bark('big', 0.6);
        }
      }
      if (tgt.isP && !moment.low && tgt.hp > 0 && tgt.hp <= tgt.maxHp * 0.3) {
        moment.low = true;
        bark('low', 1, true);
      }
      if (i.burn) {
        FX.elementHit(x, y, 'fire', 4);
        sfx.burn();
        FX.floatText(x, y - 20, `${i.loss}`, 'burn');
      } else if (i.self) {
        sfx.hurt();
        FX.floatText(x, y - 20, `-${i.loss}`, 'self');
      } else {
        if (power > 0 || i.blocked) FX.elementHit(x, y, i.el || 'none', power);
        if (i.blocked && !i.loss) {
          sfx.blocked();
          FX.floatText(x, y - 30, '格挡', 'blocked');
          FX.ring(x, y, 'rgba(160,190,230,.9)', U.size * 0.7, 6, 0.4);
        } else if (power > 0) sfx.hit(power, i.el);
        if (i.over) {
          FX.floatText(x + U.size * 0.32, y - U.size * 0.35, '克', 'ke', { dx: 0, dur: 900 });
        }
        if (i.unity) FX.ring(x, y, 'rgba(255,230,150,.9)', U.size, 5, 0.5);
      }
      if (i.loss > 0 && !i.self && !i.burn) {
        FX.floatText(x, y - 20, String(i.loss), 'dmg' + (i.loss >= 20 ? ' big' : '') + (i.over ? ' over' : ''));
      } else if (!i.blocked && !i.loss && !i.self && !i.burn) FX.floatText(x, y - 20, '0', 'blocked');
      if (i.blocked && i.loss) FX.floatText(x - U.size * 0.4, y + 10, `${i.blocked}`, 'blocked', { size: 26 });
      const dir = tgt.isP ? -1 : 1;
      U.fig.animate([{ transform: 'none', filter: 'none' }, { transform: `translateX(${dir * 12}px) rotate(${dir * 3}deg)`, filter: 'brightness(1.6) saturate(.4)', offset: 0.25 }, { transform: 'none', filter: 'none' }], { duration: 260 / spd() });
      if (tgt.isP && i.loss > 0) {
        FX.flash('rgba(184,48,31,.26)', 320);
        FX.shake(Math.min(16, 4 + i.loss / 2), 300);
        haptic(25);
      } else if (!tgt.isP && power >= 14) FX.shake(Math.min(12, power / 3), 240);
      updateUnit(U);
      await wait(i.quick ? 110 : 230);
    },
    async block(u, b) {
      const U = units.get(u.uid);
      if (!U) return;
      sfx.block();
      FX.ring(U.x, U.y, 'rgba(150,185,230,.85)', U.size * 0.8, 6, 0.45);
      FX.floatText(U.x - U.size * 0.3, U.y + U.size * 0.25, `+${b}`, 'block', { dx: -10 });
      updateUnit(U);
      U.block.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 260 });
      await wait(160);
    },
    async heal(u, got) {
      const U = units.get(u.uid);
      if (!U) return;
      sfx.heal();
      FX.sparkleUp(U.x, U.y + 20, ['#9fe0a8', '#d8ffd0', '#5fae75'], 16);
      FX.floatText(U.x, U.y - 10, `+${got}`, 'heal');
      updateUnit(U);
      await wait(200);
    },
    async status(u, key, n, o = {}) {
      const U = units.get(u.uid);
      if (!U) return;
      const d = STATUS[key];
      if (o.negated) {
        FX.floatText(U.x, U.y - U.size * 0.4, '金身 · 抵消', 'status');
        sfx.block();
      } else if (o.immune) {
        FX.floatText(U.x, U.y - U.size * 0.4, '免疫', 'status');
      } else if (d && n) {
        const txt = d.kind === 'flag' ? d.name : n > 0 ? `${d.name} +${n}` : `${d.name} ${n}`;
        FX.floatText(U.x, U.y - U.size * 0.42, txt, d.debuff ? 'debuff' : 'status', { dx: 0 });
        if (d.debuff) {
          sfx.debuff();
          FX.burst(U.x, U.y, { count: 12, color: ['rgba(120,80,160,.7)', 'rgba(60,40,90,.6)'], shape: 'ink', speed: [0.5, 2.5], life: [0.5, 0.9], size: [5, 12], grav: -0.02 });
        } else if (n > 0) {
          sfx.buff();
          FX.sparkleUp(U.x, U.y + 20, ['#ffe08a', '#fff2c4'], 10);
        }
      }
      updateUnit(U);
      await wait(150);
    },
    async unity() {
      sfx.unity();
      haptic(40);
      bark('unity', 0.6);
      wheel.classList.add('unity');
      const wr = rectOf(wheel);
      ELS.forEach((e, i) => setTimeout(() => FX.ring(wr.cx, wr.cy, EL[e].glow, L.wheel.r * (1.2 + i * 0.35), 6, 0.8), (i * 80) / spd()));
      FX.flash('rgba(255,236,180,.35)', 600);
      const t = h('div.cb-unity', { html: '<b>五行归一</b><small>木 · 火 · 土 · 金 · 水</small>' });
      root.append(t);
      anim(t, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.6)', filter: 'blur(10px)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', filter: 'blur(0)', offset: 0.25 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.96)' }], { duration: 1300, easing: 'ease-out' }).then(() => t.remove());
      for (const e of c.alive()) {
        const U = units.get(e.uid);
        if (U) FX.sparkleUp(U.x, U.y, ['#ffe08a', '#9fd0ff', '#74e0a2', '#ff8a5c', '#e8a64a'], 14);
      }
      await wait(900);
      wheel.classList.remove('unity');
      updateWheel();
    },
    async enemyAct(e, it) {
      const U = units.get(e.uid);
      if (!U) return;
      U.move.textContent = it.name;
      U.move.classList.remove('show');
      void U.move.offsetWidth;
      U.move.classList.add('show');
      setTimeout(() => U.move.classList.remove('show'), 1100 / spd());
      if (it.dmg != null) {
        const P = units.get('p');
        const dx = (P.x - U.x) * 0.18,
          dy = (P.y - U.y) * 0.18;
        await anim(U.el, [{ transform: 'none' }, { transform: `translate(${dx * -0.15}px, ${dy * -0.15}px)`, offset: 0.4 }, { transform: `translate(${dx}px, ${dy}px)` }], { duration: 230, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'none' });
        sfx.slash();
        U.el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 300 / spd(), easing: 'ease-out' });
      } else {
        const col = it.i === 'def' ? 'rgba(150,185,230,.7)' : it.i === 'debuff' ? 'rgba(130,80,170,.6)' : 'rgba(255,210,110,.6)';
        FX.glow(U.x, U.y, col, U.size * 1.1, 0.6);
        U.fig.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 400 / spd() });
        await wait(380);
      }
    },
    async enemyHit(e) {
      const U = units.get(e.uid);
      if (!U) return;
      const P = units.get('p');
      const dx = (P.x - U.x) * 0.1;
      await anim(U.el, [{ transform: 'none' }, { transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 180, fill: 'none' });
    },
    async frozenSkip(e) {
      const U = units.get(e.uid);
      if (!U) return;
      FX.ring(U.x, U.y, 'rgba(180,220,255,.9)', U.size * 0.9, 6, 0.6);
      FX.floatText(U.x, U.y - U.size * 0.4, '冰封 · 无法行动', 'status');
      await wait(480);
    },
    async death(e) {
      const U = units.get(e.uid);
      if (!U) return;
      U.dying = true;
      sfx.death();
      const tier = ENEMIES[e.id]?.tier;
      if (tier === 'boss' && BOSS_LINES[e.id]) say(U, BOSS_LINES[e.id].death, { foe: true });
      if ((tier === 'boss' || tier === 'elite') && !c.alive().length) setTimeout(() => bark('kill', 1, true), tier === 'boss' ? 1500 : 200);
      FX.inkSplash(U.x, U.y, 'rgba(28,26,23,.75)', 26);
      FX.burst(U.x, U.y, { count: 18, color: EL[e.el]?.glow || '#fff', shape: 'spark', speed: [2, 8], life: [0.3, 0.7], add: true });
      U.el.classList.add('dead');
      anim(U.el, [{ opacity: 1, filter: 'none', transform: 'scale(1)' }, { opacity: 0, filter: 'grayscale(1) blur(6px)', transform: 'scale(1.12) translateY(-10px)' }], { duration: 700, easing: 'ease-in' }).then(() => {
        U.el.remove();
        units.delete(e.uid);
      });
      await wait(320);
    },
    async spawn(e) {
      const U = makeUnit(e);
      layoutUnits(true);
      updateUnit(U);
      FX.inkSplash(U.x, U.y, 'rgba(28,26,23,.6)', 18);
      U.el.animate([{ opacity: 0, transform: 'scale(.4)', filter: 'blur(10px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }], { duration: 480 / spd(), easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      sfx.debuff();
      await wait(420);
    },
    async flee(e) {
      const U = units.get(e.uid);
      if (!U) return;
      FX.floatText(U.x, U.y - U.size * 0.4, '遁走', 'status');
      await anim(U.el, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(260px)', opacity: 0 }], { duration: 520, easing: 'ease-in' });
      U.el.remove();
      units.delete(e.uid);
    },
    async swords(delta) {
      const P = units.get('p');
      updateMech(P);
      if (delta > 0 && s.p.swords >= 5 && !moment.mech) {
        moment.mech = true;
        bark('mech', 0.8);
      }
      if (delta > 0) {
        sfx.swordAdd();
        FX.floatText(P.x, P.y - P.size * 0.62, `飞剑 +${delta}`, 'status', { dx: 0 });
        FX.sparkleUp(P.x, P.y - P.size * 0.5, ['#fff6d0', '#ffd75a'], 10);
      }
      await wait(170);
    },
    async swordStrike(target) {
      const P = units.get('p');
      const U = units.get(target.uid);
      if (!P || !U) return;
      const sw = h('div.fly-sword', { html: ICON.sword });
      root.append(sw);
      const sx = P.x + (Math.random() - 0.5) * 60,
        sy = P.y - P.size * 0.62;
      const ang = (Math.atan2(U.y - sy, U.x - sx) * 180) / Math.PI + 45;
      sfx.sword();
      await anim(sw, [{ transform: `translate(${sx}px, ${sy}px) rotate(${ang - 90}deg) scale(.6)`, opacity: 0 }, { transform: `translate(${sx}px, ${sy - 30}px) rotate(${ang}deg) scale(1)`, opacity: 1, offset: 0.3 }, { transform: `translate(${U.x}px, ${U.y}px) rotate(${ang}deg) scale(1.1)`, opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.6,0,.9,.6)' });
      sw.remove();
      FX.slash(U.x, U.y, 'rgba(255,248,220,.95)', 70, ((ang - 45) * Math.PI) / 180);
    },
    async heat(delta) {
      const P = units.get('p');
      updateMech(P);
      if (delta > 0) {
        sfx.heat();
        FX.floatText(P.x + P.size * 0.5, P.y + P.size * 0.1, `炉温 +${delta}`, 'burn', { size: 26, dx: 0 });
        FX.burst(P.x + P.size * 0.45, P.y + P.size * 0.3, { count: 8, color: ['#ffb347', '#ff6a2b'], speed: [0.5, 2.5], grav: -0.1, life: [0.4, 0.8], add: true });
      }
      await wait(130);
    },
    async explode() {
      const P = units.get('p');
      sfx.explode();
      haptic(50);
      FX.flash('rgba(255,140,60,.45)', 600);
      FX.elementHit(P.x + P.size * 0.4, P.y + P.size * 0.25, 'fire', 40);
      FX.glow(P.x, P.y, 'rgba(255,120,40,.7)', 320, 0.8);
      FX.shake(16, 420);
      FX.floatText(P.x, P.y - P.size * 0.5, '炸炉！', 'dmg big', { dx: 0 });
      bark('mech', 0.7);
      updateMech(P);
      await wait(480);
    },
    async seed(seed, mode) {
      const P = units.get('p');
      updateMech(P);
      const tok = P.mech.querySelector(`[data-uid="${seed.uid}"]`);
      const r = tok ? rectOf(tok) : { cx: P.x, cy: P.y - P.size * 0.6 };
      if (mode === 'plant') {
        sfx.seed();
        tok?.animate([{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 360 });
        FX.burst(r.cx, r.cy, { count: 10, color: ['#5fae75', '#a8d08d'], shape: 'leaf', speed: [1, 3], life: [0.4, 0.8], size: [3, 6], shrink: false });
        await wait(220);
      } else if (mode === 'grow') {
        tok?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260 });
        await wait(110);
      } else {
        sfx.bloom();
        const d = SEEDS[seed.id];
        // 开花：在原位置放一朵花
        const f = h('div.bloom-fx', { text: d.glyph });
        f.style.left = r.cx + 'px';
        f.style.top = r.cy + 'px';
        root.append(f);
        anim(f, [{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 1 }, { transform: 'translate(-50%,-90%) scale(1.8)', opacity: 0 }], { duration: 700 }).then(() => f.remove());
        FX.burst(r.cx, r.cy, { count: 24, color: ['#ffd1dc', '#ffb3c7', '#fff0f4', '#a8d08d'], shape: 'leaf', speed: [2, 6], grav: 0.04, life: [0.6, 1.2], size: [4, 8], shrink: false });
        FX.floatText(r.cx, r.cy - 20, `${d.name} · 开花`, 'heal', { size: 28, dx: 0 });
        bark('mech', 0.35);
        await wait(380);
      }
    },
    async relic(id) {
      const el = tb.relicEl(id);
      sfx.relic();
      if (el) {
        el.classList.remove('pulse');
        void el.offsetWidth;
        el.classList.add('pulse');
        const r = rectOf(el);
        FX.floatText(r.cx + 20, r.cy + 46, RELICS[id].name, 'status', { size: 22, dx: 10, dur: 900 });
      }
      tb.update();
      await wait(200);
    },
    async potion(id, target) {
      const P = units.get('p');
      sfx.potion();
      const d = POTIONS[id];
      FX.sparkleUp(P.x, P.y, [d.color, '#fff6e0'], 18);
      FX.floatText(P.x, P.y - P.size * 0.5, d.name, 'status', { dx: 0 });
      tb.update();
      await wait(260);
    },
    async choose(o) {
      // 「从几张里挑一张」：大牌一字排开
      if (o.show === 'row') {
        const i = await cardChoice({ title: o.prompt, options: o.cards, skippable: !!o.optional, skipText: '不选' });
        return i == null ? [] : [o.cards[i]];
      }
      const res = await deckView({
        title: o.prompt,
        cards: o.cards,
        pick: { count: o.count, min: o.optional ? 0 : undefined, prompt: o.prompt + (o.optional ? '（可以不选）' : ''), cancelable: !!o.optional, cancelText: '不选', confirmText: '确定' },
      });
      return res || [];
    },
    async chooseElement(o) {
      return elementChoice(o.prompt, o.options);
    },
    async toast(text) {
      toast(text, 1500);
      await wait(400);
    },
    async energy(delta) {
      energy.innerHTML = `<b>${s.p.energy}</b><small>/${c.maxEnergy()}</small>`;
      energy.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)', filter: 'brightness(1.5)' }, { transform: 'scale(1)' }], { duration: 360 });
      FX.floatText(L.energy.x, L.energy.y - 50, delta > 0 ? `灵力 +${delta}` : `灵力 ${delta}`, 'status', { size: 26, dx: 0 });
      if (delta > 0) sfx.buff();
      refreshHand();
      await wait(150);
    },
    async upgradeFlash(card) {
      sfx.buff();
      refreshHand();
      const els = card ? [cards.get(card.uid)] : s.hand.map((x) => cards.get(x.uid));
      for (const el of els) {
        if (!el) continue;
        el.classList.remove('flash-up');
        void el.offsetWidth;
        el.classList.add('flash-up');
      }
      await wait(300);
    },
    async bossPhase(e, text) {
      sfx.gong();
      const U = units.get(e.uid);
      if (U) FX.glow(U.x, U.y, 'rgba(184,48,31,.5)', U.size * 1.6, 0.9);
      FX.shake(8, 400);
      await bigTitle(text, enemyName(e), '');
      if (U) {
        U.el.className = U.el.className.replace(/uel-\w+/, 'uel-' + e.el);
        sizeUnit(U);
        U.el.querySelector('.u-el').textContent = EL[e.el].name;
      }
      syncAll();
    },
  };

  async function bigTitle(main, sub, lore) {
    const t = h('div.cb-title', h('small', { text: sub }), h('b', { text: main }), lore ? h('p', { text: lore }) : null);
    root.append(t);
    await anim(t, [{ opacity: 0, letterSpacing: '30px' }, { opacity: 1, letterSpacing: '10px', offset: 0.22 }, { opacity: 1, letterSpacing: '8px', offset: 0.8 }, { opacity: 0, letterSpacing: '8px' }], { duration: lore ? 2400 : 1500, easing: 'ease-out' });
    t.remove();
  }

  // ---------- 启动 ----------
  const c = new Combat(run, s, fx);
  if (/[?&]debug\b/.test(location.search)) globalThis.__combat = c;
  for (const e of s.enemies) markSeen('enemies', e.id);
  music(s.kind === 'boss' ? 'boss' : 'battle');
  setBg();
  buildWheel();
  placeHud();
  layoutUnits(false);
  syncAll();
  if (s.over) onOver();
  else if (s.phase === 'init') act(() => c.start());
  else {
    if (s.phase !== 'player') s.phase = 'player';
    syncAll();
    maybeCoach();
  }

  return {
    busy: () => busy,
    onResize() {
      L = computeL();
      setBg();
      placeHud();
      buildWheel();
      layoutUnits(false);
      for (const U of units.values()) updateUnit(U);
      layoutHand();
    },
    destroy() {
      destroyed = true;
      setBoost(1);
      removeEventListener('keydown', onKey);
    },
  };

  function svgArrow() {
    const NS = 'http://www.w3.org/2000/svg';
    const el = document.createElementNS(NS, 'svg');
    el.setAttribute('class', 'cb-arrow');
    el.innerHTML = '<defs><filter id="arw"><feGaussianBlur stdDeviation="1.2"/></filter></defs><path class="a-shadow"/><path class="a-line"/><g class="a-head"><path d="M-16 -14 L8 0 L-16 14 L-9 0 Z"/></g><circle class="a-ret" r="22"/>';
    const sh = el.querySelector('.a-shadow'),
      ln = el.querySelector('.a-line'),
      hd = el.querySelector('.a-head'),
      rt = el.querySelector('.a-ret');
    return {
      el,
      show(x1, y1, x2, y2) {
        el.classList.add('show');
        el.setAttribute('viewBox', `0 0 ${stage.W} ${stage.H}`);
        const mx = (x1 + x2) / 2,
          my = Math.min(y1, y2) - 80;
        const d = `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
        sh.setAttribute('d', d);
        ln.setAttribute('d', d);
        const ang = (Math.atan2(y2 - my, x2 - mx) * 180) / Math.PI;
        hd.setAttribute('transform', `translate(${x2} ${y2}) rotate(${ang})`);
        rt.setAttribute('cx', x2);
        rt.setAttribute('cy', y2);
        el.classList.toggle('locked', !!hoverTarget);
      },
      hide() {
        el.classList.remove('show');
      },
    };
  }
}
