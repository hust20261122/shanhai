// 洞府：打坐回血 / 悟道升级
import { h, anim, wait } from '../dom.js';
import { stage, rectOf } from '../stage.js';
import { app, persistRun } from '../state.js';
import { restOptions, restHeal, upgradeCard, usePotionOutside } from '../../engine/run.js';
import { canUpgrade } from '../../data/cards.js';
import { topbar } from '../topbar.js';
import { deckView, toast } from '../overlays.js';
import { sfx } from '../audio.js';
import { landscape } from '../art.js';
import { toRun, music } from '../nav.js';
import { openMenu } from './menu.js';
import * as FX from '../fx.js';
import { inkScene } from '../cardink.js';

// 休憩选项的小景
const REST_SCENES = {
  坐: ['mist|tree x=84 y=100 s=.62 k=tall|sage x=46 y=98 s=.92 aura=0', 'wood'],
  悟: ['sky|halo x=50 y=97', 'metal'],
};

export function mount(root) {
  const run = app.run;
  music('night');
  const tb = topbar({
    onDeck: () => deckView({ title: '牌组', cards: run.deck }),
    onMenu: () => openMenu(),
    onUseOutside: (slot) => usePotionOutside(run, slot) && (sfx.heal(), persistRun(), tb.update()),
    onChange: () => (persistRun(), tb.update()),
  });
  const bg = h('div.scr-bg.mist.dark', { style: { backgroundImage: `url(${landscape('night', stage.W, stage.H, 50 + run.act)})` } });
  const fire = h('div.rest-fire', h('i'), h('i'), h('i'));
  const title = h('div.rest-title', h('b', { text: '洞府' }), h('small', { text: '松风入户，篝火微明。在此稍作休整。' }));
  const opts = h('div.rest-opts');
  const o = restOptions(run);
  const done = run.restDone;
  const opt = (glyph, name, desc, enabled, fn) => {
    const sc = REST_SCENES[glyph];
    const ic = sc ? `<span class="ro-g art" style="background-image:url(${inkScene('ro_' + glyph, sc[0], sc[1], 150, 150)})"></span>` : `<span class="ro-g">${glyph}</span>`;
    const b = h('button.rest-opt' + (enabled ? '' : '.off'), { html: `${ic}<b>${name}</b><small>${desc}</small>` });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!enabled || busy) return sfx.error();
      fn(b);
    });
    return b;
  };
  let busy = false;
  const leave = h('button.btn.primary', { text: '继续前行', onclick: () => go() });
  if (!done) {
    opts.append(
      opt('坐', '打坐', o.heal ? `回复 ${o.healAmount} 点生命（${run.hp}/${run.maxHp}）` : '盘古斧之力令你无法静坐', o.heal, async (b) => {
        busy = true;
        const got = restHeal(run);
        sfx.heal();
        const r = rectOf(b);
        FX.sparkleUp(r.cx, r.cy, ['#9fe0a8', '#d8ffd0'], 30);
        FX.floatText(r.cx, r.y, `+${got}`, 'heal');
        finish('你闭目调息，周天运转，伤势渐复。');
      }),
      opt('悟', '悟道', o.upgrade ? '升级牌组中的一张牌' : '没有可以升级的牌', o.upgrade, async () => {
        const pick = await deckView({ title: '悟道', cards: run.deck, pick: { count: 1, filter: canUpgrade, upPreview: true, prompt: '选择一张牌升级（选中后可预览升级效果）', confirmText: '悟道' } });
        if (!pick || !pick.length) return;
        busy = true;
        upgradeCard(run, pick[0].uid);
        sfx.bloom();
        finish('灵台清明，豁然贯通。');
      }),
    );
  } else opts.append(h('div.rest-done', { text: run.restDone }));
  leave.style.visibility = done ? '' : 'hidden';
  const skip = h('button.btn.ghost', { text: '不休整，直接出发', onclick: () => go() });
  root.append(bg, fire, title, opts, h('div.rest-foot', done ? null : skip, leave), tb.el);
  root.classList.add(stage.portrait ? 'tp' : 'tl');

  function finish(text) {
    run.restDone = text;
    persistRun();
    tb.update();
    opts.innerHTML = '';
    opts.append(h('div.rest-done', { text }));
    skip.remove();
    leave.style.visibility = '';
    opts.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  }
  function go() {
    sfx.page();
    delete run.restDone;
    run.screen = 'map';
    persistRun();
    toRun();
  }
  return {};
}
