// 换卷：每一卷开篇的标题页
import { h } from '../dom.js';
import { stage } from '../stage.js';
import { app, persistRun } from '../state.js';
import { ACTS } from '../../data/enemies.js';
import { landscape } from '../art.js';
import { sfx } from '../audio.js';
import { toRun, music } from '../nav.js';
import { cnNum } from '../../core/util.js';
import { LAYOUTS } from '../../engine/mapgen.js';
import { omenInfo, variantName } from '../../data/omens.js';

export function mount(root) {
  const run = app.run;
  const A = ACTS[run.act];
  music(A.theme === 'guixu' ? 'night' : 'calm');
  const dark = A.theme === 'guixu';
  const bg = h('div.scr-bg.mist' + (dark ? '.dark' : ''), { style: { backgroundImage: `url(${landscape(A.theme, stage.W, stage.H, 1000 + run.act)})` } });
  const vol = h('div.ai-vol', { text: `卷${cnNum(run.act)}` });
  const name = h('div.ai-name', { text: A.name });
  const sub = h('div.ai-sub', { text: A.sub });
  const bossName = run.map?.boss ? variantName(run.map.boss[0], run.map.bossVar) : '';
  const note = h('div.ai-note', { text: run.act > 1 ? (run.asc >= 10 ? '天劫加身，伤势未能平复。' : '首领伏诛，你借山川灵气调息，伤势好了大半。') : `${A.name}之地，${bossName || '妖兽'}盘踞。万里山海，自此展卷。` });
  // 本卷的形制与异象
  const lay = LAYOUTS[run.map?.layout];
  const om = omenInfo(run.map);
  const omen = lay || om ? h('div.ai-omen', { html: `${lay ? `<div><span class="mo-k">形制</span><b>${lay.name}</b>${lay.desc}</div>` : ''}${om ? `<div><span class="mo-k red">异象</span><b>${om.name}</b>${om.desc}</div>` : ''}${run.act > 1 && bossName ? `<div><span class="mo-k">首领</span><b>${bossName}</b></div>` : ''}` }) : null;
  const tap = h('div.ai-tap', { text: '轻触展卷' });
  root.append(bg, h('div.ai-veil' + (dark ? '.dark' : '')), h('div.ai-box' + (dark ? '.dark' : ''), vol, name, sub, note, omen), tap);
  root.classList.add('act-intro');
  setTimeout(() => sfx.gong(), 250);
  let gone = false;
  const go = () => {
    if (gone) return;
    gone = true;
    sfx.page();
    run.screen = 'map';
    persistRun();
    toRun({ slow: true });
  };
  setTimeout(() => root.addEventListener('click', go), 600);
  return {};
}
