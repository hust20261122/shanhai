// 局内顶栏：生命、金币、丹药、层数、牌组、菜单 + 法宝栏
import { h } from './dom.js';
import { app } from './state.js';
import { ICON } from './icons.js';
import { RELICS } from '../data/relics.js';
import { POTIONS } from '../data/potions.js';
import { CHARACTERS } from '../data/characters.js';
import { ACTS } from '../data/enemies.js';
import { tip, relicHtml, potionHtml, modal } from './overlays.js';
import { sfx } from './audio.js';
import { cnNum } from '../core/util.js';
import { relicArt, potionArt } from './relicink.js';

export function topbar(o = {}) {
  const run = app.run;
  const el = h('div.topbar');
  const ch = CHARACTERS[run.char];
  const hp = h('div.tb-hp', { html: '' });
  const gold = h('div.tb-gold');
  const pots = h('div.tb-pots');
  const floor = h('div.tb-floor');
  const right = h('div.tb-right');
  const deckBtn = h('button.tb-btn', { html: `${ICON.deck}<span class="n"></span>`, title: '牌组', onclick: (e) => (e.stopPropagation(), sfx.click(), o.onDeck?.()) });
  if (o.onMap) right.append(h('button.tb-btn', { html: ICON.map, title: '地图', onclick: (e) => (e.stopPropagation(), sfx.click(), o.onMap()) }));
  right.append(deckBtn, h('button.tb-btn', { html: ICON.gear, title: '菜单', onclick: (e) => (e.stopPropagation(), sfx.click(), o.onMenu?.()) }));
  const left = h('div.tb-left', h('div.tb-char', { text: ch.glyph, style: { '--c': ch.color } }), hp, gold);
  el.append(left, pots, floor, right);
  const relics = h('div.relicbar');
  const wrap = h('div.tb-wrap', el, relics);

  function update() {
    const r = app.run;
    if (!r) return;
    const cs = r.combat && r.screen === 'combat' ? r.combat.p : null;
    const curHp = cs ? cs.hp : r.hp,
      maxHp = cs ? cs.maxHp : r.maxHp;
    hp.innerHTML = `${ICON.heart}<b>${Math.max(0, curHp)}</b><small>/${maxHp}</small>`;
    hp.classList.toggle('low', curHp <= maxHp * 0.3);
    gold.innerHTML = `${ICON.coin}<b>${r.gold}</b>`;
    floor.innerHTML = r.screen === 'title' ? '' : `<b>${ACTS[r.act].title}</b><small>第${cnNum(Math.max(1, r.floor))}层</small>`;
    deckBtn.querySelector('.n').textContent = r.deck.length;
    pots.innerHTML = '';
    r.potions.forEach((pid, i) => {
      const d = pid ? POTIONS[pid] : null;
      const slot = h('button.pot' + (d ? '' : '.empty'), { html: d ? `<span class="art" style="--pc:${d.color};--pi:url(${potionArt(pid, d.color)})"></span>` : '', title: d ? d.name : '空' });
      slot.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!d) return;
        sfx.click();
        o.onPotion ? o.onPotion(i, slot) : potionMenu(i, slot, o);
      });
      pots.append(slot);
    });
    relics.innerHTML = '';
    for (const rel of r.relics) {
      const d = RELICS[rel.id];
      if (!d) continue;
      const b = h('button.relic.art' + (rel.used ? '.used' : '') + (d.rar === 'B' ? '.boss' : ''), { dataset: { id: rel.id }, style: { '--ri': `url(${relicArt(rel.id)})` }, 'aria-label': d.name });
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        sfx.click();
        tip(b, relicHtml(rel.id, rel));
      });
      relics.append(b);
    }
  }
  update();
  return { el: wrap, update, relicEl: (id) => relics.querySelector(`[data-id="${id}"]`), potsEl: pots };
}

// 局外使用丹药
export function potionMenu(slot, anchor, o = {}) {
  const run = app.run;
  const id = run.potions[slot];
  const d = POTIONS[id];
  const body = h('div.modal-body.center', { html: potionHtml(id) });
  modal({
    body,
    buttons: [
      { label: '丢弃', danger: true, onClick: () => { run.potions[slot] = null; o.onChange?.(); } },
      { label: d.outside ? '服用' : '仅限战斗中使用', primary: true, disabled: !d.outside, onClick: () => o.onUseOutside?.(slot) },
    ],
  });
}
