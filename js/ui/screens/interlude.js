// 换卷：每一卷开篇的标题页
import { h } from '../dom.js';
import { stage } from '../stage.js';
import { app, persistRun } from '../state.js';
import { ACTS } from '../../data/enemies.js';
import { landscape } from '../art.js';
import { sfx } from '../audio.js';
import { toRun, music } from '../nav.js';
import { cnNum } from '../../core/util.js';

export function mount(root) {
  const run = app.run;
  const A = ACTS[run.act];
  music(A.theme === 'guixu' ? 'night' : 'calm');
  const dark = A.theme === 'guixu';
  const bg = h('div.scr-bg.mist' + (dark ? '.dark' : ''), { style: { backgroundImage: `url(${landscape(A.theme, stage.W, stage.H, 1000 + run.act)})` } });
  const vol = h('div.ai-vol', { text: `卷${cnNum(run.act)}` });
  const name = h('div.ai-name', { text: A.name });
  const sub = h('div.ai-sub', { text: A.sub });
  const note = h('div.ai-note', { text: run.act > 1 ? (run.asc >= 10 ? '天劫加身，伤势未能平复。' : '首领伏诛，你借山川灵气调息，伤势好了大半。') : '青丘之山，九尾狐出没。万里山海，自此展卷。' });
  const tap = h('div.ai-tap', { text: '轻触展卷' });
  root.append(bg, h('div.ai-veil' + (dark ? '.dark' : '')), h('div.ai-box' + (dark ? '.dark' : ''), vol, name, sub, note), tap);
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
