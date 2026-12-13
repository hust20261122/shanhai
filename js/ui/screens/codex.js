// 山海图录：卡牌 / 法宝 / 妖兽 / 丹药
import { h, clear } from '../dom.js';
import { stage } from '../stage.js';
import { meta } from '../state.js';
import { CARDS } from '../../data/cards.js';
import { RELICS } from '../../data/relics.js';
import { POTIONS } from '../../data/potions.js';
import { ENEMIES } from '../../data/enemies.js';
import { CHARACTERS } from '../../data/characters.js';
import { EL, ELS } from '../../core/elements.js';
import { cardEl, inspectCard } from '../cardview.js';
import { sfx } from '../audio.js';
import { landscape, enso } from '../art.js';
import { beastArt, hasBeast } from '../beasts.js';
import { go } from '../nav.js';
import { relicArt, potionArt } from '../relicink.js';

const RAR = { S: '起始', C: '凡品', U: '灵品', R: '仙品', B: '至宝', P: '坊市', E: '奇遇' };
const TIER = { normal: '妖兽', elite: '大妖', boss: '首领' };

export function mount(root) {
  let tab = 'cards';
  let charF = 'all';
  let elF = 'all';
  const bg = h('div.scr-bg', { style: { backgroundImage: `url(${landscape('map', stage.W, stage.H, 4)})` } });
  const head = h('div.cx-head', h('button.btn.ghost', { text: '‹ 返回', onclick: () => (sfx.click(), go('title')) }), h('b', { text: '山海图录' }), h('span.cx-prog'));
  const tabs = h('div.cx-tabs');
  const filters = h('div.cx-filters');
  const body = h('div.cx-body');
  root.append(bg, h('div.tt-veil'), head, tabs, filters, body);
  for (const [k, n] of [['cards', '卡牌'], ['relics', '法宝'], ['enemies', '妖兽'], ['potions', '丹药']]) {
    const b = h('button.cx-tab' + (k === tab ? '.on' : ''), { text: n });
    b.onclick = (e) => {
      e.stopPropagation();
      tab = k;
      [...tabs.children].forEach((x) => x.classList.toggle('on', x === b));
      sfx.page();
      render();
    };
    tabs.append(b);
  }
  const collectable = {
    cards: Object.values(CARDS).filter((d) => ['S', 'C', 'U', 'R'].includes(d.rar)),
    relics: Object.keys(RELICS),
    enemies: Object.keys(ENEMIES).filter((k) => !ENEMIES[k].hidden),
    potions: Object.keys(POTIONS),
  };
  function prog() {
    const seen = (k, list) => list.filter((x) => meta.seen[k][typeof x === 'string' ? x : x.id]).length;
    const a = seen('cards', collectable.cards),
      b = seen('relics', collectable.relics),
      c = seen('enemies', collectable.enemies),
      d = seen('potions', collectable.potions);
    const all = collectable.cards.length + collectable.relics.length + collectable.enemies.length + collectable.potions.length;
    head.querySelector('.cx-prog').textContent = `已收录 ${a + b + c + d} / ${all}`;
  }
  function chip(label, on, fn) {
    const b = h('button.chip' + (on ? '.on' : ''), { text: label });
    b.onclick = (e) => (e.stopPropagation(), sfx.click(), fn());
    return b;
  }
  function render() {
    clear(body);
    clear(filters);
    prog();
    body.scrollTop = 0;
    if (tab === 'cards') {
      filters.append(
        chip('全部', charF === 'all', () => ((charF = 'all'), render())),
        chip('通用', charF === 'none', () => ((charF = 'none'), render())),
        ...Object.values(CHARACTERS).map((c) => chip(c.title, charF === c.id, () => ((charF = c.id), render()))),
        h('span.cx-sep'),
        chip('五行', elF === 'all', () => ((elF = 'all'), render())),
        ...[...ELS, 'none'].map((e) => chip(EL[e].name, elF === e, () => ((elF = e), render()))),
      );
      const grid = h('div.cx-grid');
      const ord = { S: 0, C: 1, U: 2, R: 3 };
      const list = collectable.cards
        .filter((d) => (charF === 'all' ? true : charF === 'none' ? !d.char : d.char === charF))
        .filter((d) => elF === 'all' || d.el === elF)
        .sort((a, b) => ELS.concat('none').indexOf(a.el) - ELS.concat('none').indexOf(b.el) || ord[a.rar] - ord[b.rar]);
      for (const d of list) {
        const seen = meta.seen.cards[d.id];
        const cell = h('div.cx-cell');
        if (seen) {
          cell.append(cardEl({ id: d.id, up: false }));
          cell.onclick = (e) => (e.stopPropagation(), inspectCard({ id: d.id, up: false }));
        } else cell.append(h('div.card-back.unseen'), h('span.cx-q', { text: '？' }));
        grid.append(cell);
      }
      body.append(grid);
    } else if (tab === 'relics') {
      const order = ['S', 'C', 'U', 'R', 'B', 'P', 'E'];
      const list = collectable.relics.slice().sort((a, b) => order.indexOf(RELICS[a].rar) - order.indexOf(RELICS[b].rar));
      const wrap = h('div.cx-list');
      for (const id of list) {
        const d = RELICS[id];
        const seen = meta.seen.relics[id];
        wrap.append(
          h('div.cx-row' + (seen ? '' : '.unseen'), { html: `<i class="relic${d.rar === 'B' ? ' boss' : ''}${seen ? ' art' : ''}"${seen ? ` style="--ri:url(${relicArt(id)})"` : ''}>${seen ? '' : '？'}</i><div><b>${seen ? d.name : '？？？'}</b><small>${RAR[d.rar]}${d.char ? ` · ${CHARACTERS[d.char].title}` : ''}</small><p>${seen ? d.desc : '尚未得见'}</p></div>` }),
        );
      }
      body.append(wrap);
    } else if (tab === 'enemies') {
      const wrap = h('div.cx-list');
      const tierOrd = { normal: 0, elite: 1, boss: 2 };
      const list = collectable.enemies.slice();
      // 异兽图：逐只在空闲时绘制，未遭遇的只显出墨影
      const later = [];
      for (const id of list) {
        const d = ENEMIES[id];
        const seen = meta.seen.enemies[id];
        const drawn = hasBeast(id);
        if (drawn) later.push(id);
        wrap.append(
          h('div.cx-row.enemy' + (seen ? '' : '.unseen'), {
            html: `${drawn ? `<i class="cx-eg drawn" data-id="${id}"></i>` : `<i class="cx-eg uel-${d.el}" style="background-image:url(${enso(64, '#1c1a17', id.length)})">${seen ? d.glyph : '？'}</i>`}<div><b>${seen ? d.name : '？？？'}</b><small>${seen ? `<span class="el-txt el-${d.el}">${EL[d.el].name}</span> · ${TIER[d.tier || 'normal']}` : TIER[d.tier || 'normal']}</small><p>${seen ? d.lore || '' : '尚未遭遇'}</p></div>`,
          }),
        );
      }
      body.append(wrap);
      const idle = globalThis.requestIdleCallback || ((f) => setTimeout(f, 16));
      const step = () => {
        if (!wrap.isConnected) return;
        for (const id of later.splice(0, 3)) {
          const slot = wrap.querySelector(`.cx-eg[data-id="${id}"]`);
          if (slot) slot.append(h('img', { src: beastArt(id, ENEMIES[id].el, 192), alt: '' }));
        }
        if (later.length) idle(step);
      };
      idle(step);
    } else {
      const wrap = h('div.cx-list');
      for (const id of collectable.potions) {
        const d = POTIONS[id];
        const seen = meta.seen.potions[id];
        wrap.append(h('div.cx-row' + (seen ? '' : '.unseen'), { html: `<i class="potion-ic${seen ? ' art' : ''}" style="--pc:${seen ? d.color : '#777'}${seen ? `;--pi:url(${potionArt(id, d.color)})` : ''}">${seen ? '' : '？'}</i><div><b>${seen ? d.name : '？？？'}</b><small>${{ C: '凡品', U: '灵品', R: '仙品' }[d.rar]}</small><p>${seen ? d.desc : '尚未得见'}</p></div>` }));
      }
      body.append(wrap);
    }
  }
  render();
  return {};
}
