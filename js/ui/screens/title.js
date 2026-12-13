// 卷首（标题画面）
import { h, wait } from '../dom.js';
import { stage } from '../stage.js';
import { app, meta, persistRun, scanSeen } from '../state.js';
import { CHAR_ORDER } from '../../data/characters.js';
import { newRun } from '../../engine/run.js';
import { boonsFor } from '../../engine/growth.js';
import { hashStr } from '../../core/rng.js';
import { CHARACTERS } from '../../data/characters.js';
import { ACTS } from '../../data/enemies.js';
import { landscape } from '../art.js';
import { sfx } from '../audio.js';
import { confirmBox } from '../overlays.js';
import { go, toRun, music } from '../nav.js';
import { openSettings } from './menu.js';
import { openRules } from './rules.js';
import { cnNum, fmtTime } from '../../core/util.js';

export function mount(root) {
  music('calm');
  const bg = h('div.scr-bg.mist', { style: { backgroundImage: `url(${landscape('title', stage.W, stage.H, 3)})` } });
  const title = h('div.tt-title');
  ' 山海墨卷'.trim()
    .split('')
    .forEach((ch, i) => title.append(h('span', { text: ch, style: { animationDelay: 0.25 + i * 0.22 + 's' } })));
  const seal = h('div.tt-seal', { html: '五行<br>符箓' });
  const sub = h('div.tt-sub', { text: '山海经 · 五行相生 · 卡牌构筑' });
  const menu = h('div.tt-menu');
  const run = app.run;
  const item = (label, sub2, fn, cls = '') => {
    const b = h('button.tt-item' + (cls ? '.' + cls : ''), { html: `<b>${label}</b>${sub2 ? `<small>${sub2}</small>` : ''}` });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      fn();
    });
    return b;
  };
  if (run && !['victory', 'defeat'].includes(run.screen)) {
    const ch = CHARACTERS[run.char];
    menu.append(item('继续旅程', `${run.daily ? '每日一卷 · ' : ''}${ch.title}·${ch.name} · ${ACTS[run.act].name} 第${cnNum(Math.max(1, run.floor))}层${run.asc ? ` · 天劫${run.asc}` : ''}`, () => toRun({ slow: true }), 'main'));
  }
  // 每日一卷：同一天同一张山海图、同一位主角（三人轮换），记录当日最好成绩
  const today = dailyKey();
  const dch = CHARACTERS[CHAR_ORDER[dayIndex() % CHAR_ORDER.length]];
  const drec = meta.daily?.[today];
  const dsub = `今日：${dch.title}·${dch.name}${drec ? (drec.won ? ' · 已功成' : ` · 最远第${cnNum(drec.floor)}层`) : ' · 同一卷，同一命'}`;
  const startDaily = async () => {
    if (run && !['victory', 'defeat'].includes(run.screen) && !(await confirmBox('开始每日一卷将放弃当前进度。<br>确定吗？', '开始', '取消'))) return;
    sfx.gong();
    const r = newRun(dch.id, 0, hashStr('shanhai-daily-' + today), boonsFor(meta, dch.id));
    r.daily = today;
    r.screen = 'actIntro';
    app.run = r;
    scanSeen();
    persistRun();
    toRun({ slow: true });
  };
  menu.append(
    item('新的旅程', '', async () => {
      if (run && !['victory', 'defeat'].includes(run.screen) && !(await confirmBox('开始新的旅程将放弃当前进度。<br>确定吗？', '开始', '取消'))) return;
      go('charselect');
    }, run ? '' : 'main'),
    item('每日一卷', dsub, startDaily, 'daily'),
    item('山海图录', '卡牌 · 法宝 · 妖兽', () => go('codex')),
    h('div.tt-row', item('道典', '', () => openRules()), item('设置', '', () => openSettings())),
  );
  const t = meta.totals;
  const foot = h('div.tt-foot', {
    text: t.runs ? `已游历 ${t.runs} 局 · 功成 ${t.wins} 次 · 五行归一 ${t.unity} 次 · 历时 ${fmtTime(t.playMs)}` : '一局约四十分钟，随时可以离开，进度自动保存',
  });
  root.append(bg, h('div.tt-veil'), title, seal, sub, menu, foot);
  root.classList.add(stage.portrait ? 'tp' : 'tl');
  if (stage.portrait && stage.H < 1320) {
    // 矮竖屏：菜单会盖住副标题；竖排大字也要按高度收一收，不压到菜单
    root.classList.add('short');
    const top = Math.max(36, Math.round(stage.H * 0.045));
    const fs = Math.max(84, Math.min(130, Math.floor((stage.H - 500 - top) / 4.2)));
    root.style.setProperty('--tt-top', top + 'px');
    root.style.setProperty('--tt-fs', fs + 'px');
    root.style.setProperty('--tt-k', (fs / 130).toFixed(3));
  }
  menu.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1100, fill: 'backwards', easing: 'ease-out' });
  setTimeout(() => sfx.gong(), 300);
  return {};
}

// 本地日期（玩家所在时区）作为每日种子
export function dailyKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayIndex(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
