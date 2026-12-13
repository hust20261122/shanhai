// 战利品 / 秘藏
import { h, wait, anim } from '../dom.js';
import { stage } from '../stage.js';
import { app, persistRun } from '../state.js';
import { takeReward, leaveReward, canGainPotion, usePotionOutside } from '../../engine/run.js';
import { RELICS } from '../../data/relics.js';
import { POTIONS } from '../../data/potions.js';
import { ACTS } from '../../data/enemies.js';
import { topbar } from '../topbar.js';
import { cardChoice, deckView, modal, toast, confirmBox, relicHtml } from '../overlays.js';
import { sfx } from '../audio.js';
import { landscape, enso } from '../art.js';
import { toRun, music } from '../nav.js';
import { openMenu } from './menu.js';
import { ICON } from '../icons.js';
import * as FX from '../fx.js';
import { rectOf } from '../stage.js';
import { relicArt, potionArt, scrollArt } from '../relicink.js';

export function mount(root) {
  const run = app.run;
  const rw = run.reward;
  if (!rw) {
    run.screen = 'map';
    return toRun({ instant: true });
  }
  const theme = ACTS[run.act].theme;
  music(theme === 'guixu' ? 'night' : 'calm');
  const isTreasure = rw.kind === 'treasure';
  const tb = topbar({
    onDeck: () => deckView({ title: '牌组', cards: run.deck }),
    onMenu: () => openMenu(),
    onUseOutside: (slot) => usePotionOutside(run, slot) && (sfx.heal(), persistRun(), tb.update()),
    onChange: () => (persistRun(), tb.update(), render()),
  });
  const bg = h('div.scr-bg.mist' + (theme === 'guixu' ? '.dark' : ''), { style: { backgroundImage: `url(${landscape(theme, stage.W, stage.H, run.seed % 97 + (run.floor % 4))})` } });
  const panel = h('div.rw-panel');
  const title = h('div.rw-title', { text: isTreasure ? '秘藏' : rw.kind === 'boss' ? '镇山之宝' : '战利品' });
  const sub = h('div.rw-sub', { text: isTreasure ? '尘封的石匣里，灵光隐隐' : rw.kind === 'boss' ? `${ACTS[run.act].name}之主已伏诛` : rw.kind === 'elite' ? '大妖伏诛' : '妖兽伏诛' });
  const list = h('div.rw-list');
  const next = h('button.btn.primary', { text: rw.kind === 'boss' ? (run.act >= 3 ? '功德圆满' : '踏上下一卷') : '继续前行', onclick: () => leave() });
  panel.append(title, sub, list, h('div.rw-foot', next));
  root.append(bg, h('div.rw-veil'), panel, tb.el);

  function itemRow(it, idx) {
    let icon = '',
      label = '',
      desc = '',
      cls = 't-' + it.type;
    if (it.type === 'gold') {
      icon = `<i class="rw-ic gold">${ICON.coin}</i>`;
      label = `${it.n} 金`;
    } else if (it.type === 'potion') {
      const d = POTIONS[it.id];
      icon = `<i class="rw-ic pot art" style="--pc:${d.color};--pi:url(${potionArt(it.id, d.color)})"></i>`;
      label = d.name;
      desc = d.desc + (canGainPotion(run) ? '' : '<em>（丹药栏已满）</em>');
    } else if (it.type === 'relic') {
      const d = RELICS[it.id];
      icon = `<i class="rw-ic relic art${d.rar === 'B' ? ' boss' : ''}" style="--ri:url(${relicArt(it.id)})"></i>`;
      label = d.name;
      desc = d.desc;
    } else if (it.type === 'card') {
      icon = `<i class="rw-ic scroll art" style="--pi:url(${scrollArt()})"></i>`;
      label = '一卷符箓';
      desc = it.skipped ? '已放弃（仍可回头选择）' : '从三张卡牌中选择一张加入牌组';
    } else if (it.type === 'bossRelic') {
      icon = `<i class="rw-ic relic boss">宝</i>`;
      label = '至宝';
      desc = '从三件至宝中择一';
    }
    const b = h('button.rw-item.' + cls + (it.taken ? '.taken' : ''), { html: `${icon}<span class="rw-t"><b>${label}</b>${desc ? `<small>${desc}</small>` : ''}</span>` });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!it.taken) take(it, idx, b);
    });
    return b;
  }
  function render() {
    list.innerHTML = '';
    rw.items.forEach((it, i) => {
      if (it.taken) return;
      list.append(itemRow(it, i));
    });
    if (!list.children.length) list.append(h('div.rw-empty', { text: '收获已尽' }));
    tb.update();
  }
  async function take(it, idx, el) {
    if (it.type === 'card') {
      const ch = await cardChoice({ title: '择一卷符箓', options: it.options, skipText: '放弃' });
      if (ch == null) {
        it.skipped = true;
        persistRun();
        render();
        return;
      }
      takeReward(run, idx, ch);
      sfx.page();
    } else if (it.type === 'bossRelic') {
      const ch = await pickBossRelic(it.options);
      if (ch == null) return;
      takeReward(run, idx, ch);
      sfx.relic();
    } else if (it.type === 'potion' && !canGainPotion(run)) {
      toast('丹药栏已满，可点顶栏的丹药丢弃');
      sfx.error();
      return;
    } else {
      if (!takeReward(run, idx)) return;
      if (it.type === 'gold') sfx.coin();
      else if (it.type === 'relic') sfx.relic();
      else sfx.potion();
      const r = rectOf(el);
      FX.sparkleUp(r.x + 40, r.cy, it.type === 'gold' ? ['#ffe08a', '#e7c977'] : ['#fff6d6', '#ffd768'], 14);
    }
    persistRun();
    await anim(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(40px)' }], { duration: 200 });
    render();
  }
  function pickBossRelic(opts) {
    return new Promise((res) => {
      const body = h('div.boss-relics');
      let m;
      opts.forEach((id, i) => {
        const d = RELICS[id];
        body.append(
          h('button.br-item', {
            html: `<i class="relic boss art" style="--ri:url(${relicArt(id)})"></i><b>${d.name}</b><small>${d.desc}</small>`,
            onclick: (e) => {
              e.stopPropagation();
              res(i);
              m.close();
            },
          }),
        );
      });
      m = modal({ title: '择一件至宝', body, buttons: [{ label: '再想想', onClick: () => res(null) }], onClose: () => res(null) });
    });
  }
  async function leave() {
    const left = rw.items.filter((it) => !it.taken && ['gold', 'relic', 'bossRelic'].includes(it.type));
    if (left.length && !(await confirmBox('还有未领取的战利品，确定离开？', '离开', '回去看看'))) return;
    sfx.page();
    leaveReward(run);
    persistRun();
    toRun({ slow: rw.kind === 'boss' });
  }

  if (isTreasure && !rw.opened) {
    // 开匣动画
    list.style.visibility = 'hidden';
    next.style.visibility = 'hidden';
    const box = h('button.rw-chest', h('img', { src: enso(220, '#7a5a12', 23), alt: '' }), h('span', { text: '宝' }), h('small', { text: '轻触开启' }));
    panel.insertBefore(box, list);
    box.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (box.dataset.open) return;
      box.dataset.open = 1;
      sfx.gong();
      const r = rectOf(box);
      FX.glow(r.cx, r.cy, 'rgba(255,215,120,.7)', 260, 0.9);
      FX.sparkleUp(r.cx, r.cy, ['#ffe08a', '#fff2c4', '#e7c977'], 40);
      await anim(box, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0, filter: 'brightness(2)' }], { duration: 420 });
      box.remove();
      rw.opened = true;
      persistRun();
      list.style.visibility = '';
      next.style.visibility = '';
      list.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 360 });
    });
  }
  render();
  panel.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
  return {};
}
