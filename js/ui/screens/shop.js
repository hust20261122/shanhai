// 坊市
import { h, anim } from '../dom.js';
import { stage, rectOf } from '../stage.js';
import { app, persistRun } from '../state.js';
import { shopBuy, shopRemove, removeCost, canGainPotion, usePotionOutside } from '../../engine/run.js';
import { RELICS } from '../../data/relics.js';
import { POTIONS } from '../../data/potions.js';
import { CARDS } from '../../data/cards.js';
import { ACTS } from '../../data/enemies.js';
import { topbar } from '../topbar.js';
import { cardEl, inspectCard } from '../cardview.js';
import { deckView, toast, tip, relicHtml, potionHtml, confirmBox } from '../overlays.js';
import { sfx } from '../audio.js';
import { landscape } from '../art.js';
import { toRun, music } from '../nav.js';
import { openMenu } from './menu.js';
import * as FX from '../fx.js';
import { relicArt, potionArt } from '../relicink.js';

const LINES = ['客官，随便看看。', '这些可都是好东西。', '童叟无欺，概不赊账。', '机缘难得，错过可就没了。', '山里的妖怪越来越凶了，多备些丹药吧。'];

export function mount(root) {
  const run = app.run;
  const sh = run.shop;
  if (!sh) {
    run.screen = 'map';
    return toRun({ instant: true });
  }
  music('calm');
  const theme = ACTS[run.act].theme;
  const tb = topbar({
    onDeck: () => deckView({ title: '牌组', cards: run.deck }),
    onMenu: () => openMenu(),
    onUseOutside: (slot) => usePotionOutside(run, slot) && (sfx.heal(), persistRun(), tb.update()),
    onChange: () => (persistRun(), render()),
  });
  const bg = h('div.scr-bg' + (theme === 'guixu' ? '.dark' : ''), { style: { backgroundImage: `url(${landscape(theme, stage.W, stage.H, 77)})` } });
  const wrap = h('div.shop-wrap');
  const say = h('div.shop-say', { text: LINES[(run.floor + run.act) % LINES.length] });
  const head = h('div.shop-head', h('div.shop-sign', { text: '坊市' }), say);
  const cardsRow = h('div.shop-cards');
  const side = h('div.shop-side');
  const leave = h('button.btn.primary', { text: '离开坊市', onclick: () => (sfx.page(), (run.shop = null), (run.screen = 'map'), persistRun(), toRun()) });
  wrap.append(head, cardsRow, side, h('div.shop-foot', leave));
  root.append(bg, h('div.rw-veil'), wrap, tb.el);
  root.classList.add(stage.portrait ? 'tp' : 'tl');

  function speak(t) {
    say.textContent = t;
    say.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 300 });
  }
  function buy(kind, idx, el) {
    const it = sh[kind][idx];
    if (it.sold) return;
    if (run.gold < it.price) {
      sfx.error();
      speak('灵石不够啊，客官。');
      el.animate([{ translate: '0 0' }, { translate: '-6px 0' }, { translate: '6px 0' }, { translate: '0 0' }], { duration: 220 });
      return;
    }
    if (it.kind === 'potion' && !canGainPotion(run)) {
      sfx.error();
      speak('您的丹药囊已经装满了。');
      return;
    }
    if (!shopBuy(run, kind, idx)) return;
    sfx.coin();
    const r = rectOf(el);
    FX.sparkleUp(r.cx, r.cy, ['#ffe08a', '#e7c977'], 16);
    speak(['好眼力！', '承惠。', '此物与您有缘。'][idx % 3]);
    persistRun();
    render();
  }
  let armed = null,
    armedAt = 0;
  function render() {
    cardsRow.innerHTML = '';
    sh.cards.forEach((it, i) => {
      const cell = h('div.shop-card' + (it.sold ? '.sold' : '') + (it.sale ? '.sale' : '') + (run.gold < it.price ? '.poor' : ''));
      if (!it.sold) {
        const el = cardEl({ id: it.id, up: it.up }, { price: it.price });
        cell.append(el);
        if (it.sale) cell.append(h('span.sale-tag', { text: '半价' }));
        let pt,
          longF = false;
        cell.addEventListener('pointerdown', () => {
          longF = false;
          pt = setTimeout(() => {
            longF = true;
            inspectCard({ id: it.id, up: it.up });
          }, 450);
        });
        cell.addEventListener('pointerup', () => clearTimeout(pt));
        cell.addEventListener('pointerleave', () => clearTimeout(pt));
        cell.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!longF) buy('cards', i, cell);
        });
      } else cell.append(h('div.sold-mark', { text: '已售' }));
      cardsRow.append(cell);
    });
    side.innerHTML = '';
    armed = null;
    const sec = (t) => h('div.shop-sec', { text: t });
    const rel = h('div.shop-row');
    sh.relics.forEach((it, i) => {
      const d = RELICS[it.id];
      const b = h('button.shop-item' + (it.sold ? '.sold' : '') + (run.gold < it.price ? '.poor' : ''), { html: it.sold ? '<span class="sold-mark">已售</span>' : `<i class="relic art${d.rar === 'B' ? ' boss' : ''}" style="--ri:url(${relicArt(it.id)})"></i><b>${d.name}</b><span class="price"><i class="coin-dot"></i>${it.price}</span>` });
      if (!it.sold) {
        b.addEventListener('click', async (e) => {
          e.stopPropagation();
          const again = armed === b && Date.now() - armedAt < 8000;
          if (!again) tip(b, relicHtml(it.id) + `<div class="tip-note">再点一次购买</div>`);
          if (again) {
            armed = null;
            buy('relics', i, b);
          } else {
            armed = b;
            armedAt = Date.now();
          }
        });
      }
      rel.append(b);
    });
    const pot = h('div.shop-row');
    sh.potions.forEach((it, i) => {
      const d = POTIONS[it.id];
      const b = h('button.shop-item' + (it.sold ? '.sold' : '') + (run.gold < it.price ? '.poor' : ''), { html: it.sold ? '<span class="sold-mark">已售</span>' : `<i class="potion-ic art" style="--pc:${d.color};--pi:url(${potionArt(it.id, d.color)})"></i><b>${d.name}</b><span class="price"><i class="coin-dot"></i>${it.price}</span>` });
      if (!it.sold) {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const again = armed === b && Date.now() - armedAt < 8000;
          if (!again) tip(b, potionHtml(it.id) + `<div class="tip-note">再点一次购买</div>`);
          if (again) {
            armed = null;
            buy('potions', i, b);
          } else {
            armed = b;
            armedAt = Date.now();
          }
        });
      }
      pot.append(b);
    });
    const cost = removeCost(run);
    const rm = h('button.shop-item.remove' + (sh.removed ? '.sold' : '') + (run.gold < cost ? '.poor' : ''), { html: sh.removed ? '<span class="sold-mark">今日已洗髓</span>' : `<i class="relic">髓</i><b>洗髓</b><small>删去一张牌</small><span class="price"><i class="coin-dot"></i>${cost}</span>` });
    if (!sh.removed)
      rm.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (run.gold < cost) {
          sfx.error();
          speak('洗髓伐骨，可不便宜。');
          return;
        }
        const pick = await deckView({ title: '洗髓', cards: run.deck, pick: { count: 1, prompt: `花费 ${cost} 金，从牌组中删去一张牌`, confirmText: '删去' } });
        if (!pick || !pick.length) return;
        if (shopRemove(run, pick[0].uid)) {
          sfx.stamp();
          speak('去芜存菁，善哉。');
          persistRun();
          render();
        }
      });
    side.append(sec('法宝'), rel, sec('丹药'), pot, sec('服务'), h('div.shop-row', rm));
    tb.update();
  }
  render();
  return {};
}
