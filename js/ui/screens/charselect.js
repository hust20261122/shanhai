// 择一道统：选择角色与天劫难度
import { h } from '../dom.js';
import { stage } from '../stage.js';
import { app, meta, persistRun, persistMeta, scanSeen } from '../state.js';
import { growthOf, realmName, xpNeed, boonsFor, loadoutPool, loadoutOf, mastered, PERKS, PERK_MAX, perkText, MASTER } from '../../engine/growth.js';
import { CARDS } from '../../data/cards.js';
import { deckView, modal } from '../overlays.js';
import { CHARACTERS, CHAR_ORDER } from '../../data/characters.js';
import { RELICS } from '../../data/relics.js';
import { EL } from '../../core/elements.js';
import { ASC_DESC, MAX_ASC } from '../../engine/asc.js';
import { newRun } from '../../engine/run.js';
import { enso, landscape, cardArt } from '../art.js';
import { heroArt } from '../beasts.js';
import { sfx } from '../audio.js';
import { go, toRun } from '../nav.js';
import { relicArt, potionArt } from '../relicink.js';

export function mount(root) {
  let pick = app.lastChar && CHARACTERS[app.lastChar] ? app.lastChar : 'sword';
  const ascOf = (id) => Math.min(MAX_ASC, meta.chars[id]?.maxAsc ?? 0);
  let asc = Math.min(app.lastAsc ?? 0, ascOf(pick));
  const bg = h('div.scr-bg.mist', { style: { backgroundImage: `url(${landscape('qingqiu', stage.W, stage.H, 21)})` } });
  const head = h('div.cs-head', h('b', { text: '择一道统' }), h('small', { text: '三条修行之路，共用五行卡池，各有亲和与绝技' }));
  const list = h('div.cs-list');
  const cardsEl = {};
  for (const id of CHAR_ORDER) {
    const ch = CHARACTERS[id];
    const rec = meta.chars[id] || {};
    const rel = RELICS[ch.relic];
    const el = h(
      'button.cs-card',
      { style: { '--c': ch.color } },
      h('div.cs-fig.drawn', h('img.cs-hero', { src: heroArt(id, 320), alt: '' })),
      h(
        'div.cs-info',
        h('div.cs-name', h('b', { text: ch.name }), h('small', { text: `${ch.title} · ${ch.sect}` })),
        h('div.cs-els', { html: ch.els.map((e) => `<i class="el-txt el-${e}">${EL[e].name}</i>`).join('') + `<span>生命 ${ch.hp}</span><span>${ch.style}</span>` }),
        h('div.cs-blurb', { text: ch.blurb }),
        h('div.cs-mech', { html: ch.mech.replace(/^([^：]+)：/, '<b>$1</b>：') }),
        h('div.cs-relic', { html: `<i class="relic-dot art" style="--ri:url(${relicArt(ch.relic)})"></i><b>${rel.name}</b>　${rel.desc}` }),
        h('div.cs-rec', { html: `<b>${realmName(growthOf(meta, id).lv)}</b><i><u style="transform:scaleX(${(growthOf(meta, id).xp / xpNeed(growthOf(meta, id).lv)).toFixed(3)})"></u></i>${rec.runs ? `${rec.wins || 0} 胜 / ${rec.runs} 局${rec.maxAsc ? ` · 天劫 ${ascOf(id)}` : ''}` : '尚未踏上此道'}` }),
      ),
    );
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pick !== id) {
        pick = id;
        asc = Math.min(asc, ascOf(id));
        sfx.card(ch.els[0]);
        render();
      }
    });
    cardsEl[id] = el;
    list.append(el);
  }
  const ascBox = h('div.cs-asc');
  const growBox = h('div.cs-grow');
  const back = h('button.btn.ghost', { text: '返回', onclick: () => (sfx.click(), go('title')) });
  const start = h('button.btn.primary', { text: '启程', onclick: () => begin() });
  root.append(bg, h('div.tt-veil'), head, list, growBox, ascBox, h('div.cs-foot', back, start));
  root.classList.add(stage.portrait ? 'tp' : 'tl');

  // 修为与藏经阁：显示所选主角的境界、开局加成与带入的收录牌
  function renderGrow() {
    const g = growthOf(meta, pick);
    const b = boonsFor(meta, pick);
    growBox.innerHTML = '';
    const perks = h('button.cg-perks', { html: `<b>${realmName(g.lv)}</b><small>第 ${g.lv} 级 · 修为 ${g.xp}/${xpNeed(g.lv)}</small>`, onclick: (e) => (e.stopPropagation(), sfx.click(), showPerks()) });
    const lib = h('div.cg-lib');
    if (!b.slots) lib.append(h('span.cg-lock', { text: `藏经阁：第 ${PERKS.find((p) => p.k === 'slot').lv} 级开启，可带收录的牌开局` }));
    else {
      lib.append(h('span.cg-l', { text: '藏经阁' }));
      const chosen = loadoutOf(meta, pick, b.slots);
      for (let i = 0; i < b.slots; i++) {
        const id = chosen[i];
        lib.append(
          h('button.cg-slot' + (id ? `.el-${CARDS[id].el}` : '.empty'), {
            html: id ? `${CARDS[id].name}${mastered(meta, id) ? '<em>+</em>' : ''}` : '＋ 带牌',
            onclick: (e) => (e.stopPropagation(), pickLoadout(b.slots)),
          }),
        );
      }
    }
    growBox.append(perks, lib);
  }
  async function pickLoadout(slots) {
    sfx.click();
    const pool = loadoutPool(meta, pick);
    const objs = pool.map((id) => ({ id, up: mastered(meta, id) }));
    const cur = loadoutOf(meta, pick, slots);
    const r = await deckView({
      title: '藏经阁',
      cards: objs,
      sort: 'el',
      pick: {
        count: slots,
        min: 0,
        sel: objs.filter((o) => cur.includes(o.id)),
        prompt: pool.length ? `选最多 ${slots} 张带入开局。同一张牌收录满 ${MASTER} 局即参悟，带入时已升级` : '还没有收录的牌：一局结束时，牌组里的牌会收进藏经阁',
        confirmText: '带入',
      },
    });
    if (!r) return;
    meta.loadout ||= {};
    meta.loadout[pick] = r.map((c) => c.id);
    persistMeta();
    renderGrow();
  }
  function showPerks() {
    const g = growthOf(meta, pick);
    const rows = [];
    for (let lv = 2; lv <= PERK_MAX; lv++)
      for (const p of PERKS.filter((x) => x.lv === lv)) rows.push(`<div class="pk-row${lv <= g.lv ? ' on' : ''}${lv === g.lv + 1 ? ' next' : ''}"><b>${realmName(lv)}</b><span>${perkText(p)}</span></div>`);
    rows.push(`<div class="pk-row${g.lv > PERK_MAX ? ' on' : ''}"><b>此后</b><span>每升一级，起始生命 +1</span></div>`);
    modal({ title: `${CHARACTERS[pick].name}的修为`, body: `<div class="pk-sub">每局结束，本局功德即化为修为。境界越高，开局越从容。</div><div class="pk-list">${rows.join('')}</div>`, buttons: [{ label: '知道了', primary: true }], cls: 'pk-modal' });
  }

  function render() {
    for (const id of CHAR_ORDER) cardsEl[id].classList.toggle('on', id === pick);
    renderGrow();
    const max = ascOf(pick);
    ascBox.innerHTML = '';
    const dec = h('button.asc-btn', { text: '‹', disabled: asc <= 0 });
    const inc = h('button.asc-btn', { text: '›', disabled: asc >= max });
    dec.onclick = (e) => (e.stopPropagation(), asc > 0 && (asc--, sfx.click(), render()));
    inc.onclick = (e) => (e.stopPropagation(), asc < max && (asc++, sfx.click(), render()));
    ascBox.append(
      h('span.asc-l', { text: '天劫' }),
      dec,
      h('b.asc-n' + (asc ? '.hot' : ''), { text: asc }),
      inc,
      h('span.asc-d', { html: (asc ? ASC_DESC.slice(1, asc + 1).map((d) => d.replace(/^.+?：/, '')).join('；') : ASC_DESC[0]) + (max < MAX_ASC ? `<small>　以当前最高天劫通关可解锁下一重</small>` : '') }),
    );
  }
  function begin() {
    sfx.gong();
    app.lastChar = pick;
    app.lastAsc = asc;
    const run = newRun(pick, asc, undefined, boonsFor(meta, pick));
    run.screen = 'actIntro';
    app.run = run;
    scanSeen();
    persistRun();
    toRun({ slow: true });
  }
  render();
  return {};
}
