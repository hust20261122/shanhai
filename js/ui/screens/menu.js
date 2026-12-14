// 局内菜单与设置面板
import { h } from '../dom.js';
import { app, settings, persistSettings, persistRun, dropRun, meta, persistMeta } from '../state.js';
import { modal, confirmBox, toast } from '../overlays.js';
import { applyVolumes, sfx, unlockAudio } from '../audio.js';
import { applyPower } from '../idle.js';
import { resizeFx } from '../fx.js';
import { go } from '../nav.js';
import { wipeAll } from '../../core/save.js';
import { recordRun } from './end.js';
import { exportSave, importSave } from '../saveio.js';

export function settingsBody(o = {}) {
  const body = h('div.settings');
  const slider = (key, label) => {
    const val = h('span.set-val', { text: Math.round(settings[key] * 100) });
    const inp = h('input', { type: 'range', min: 0, max: 100, value: Math.round(settings[key] * 100) });
    inp.addEventListener('input', () => {
      settings[key] = inp.value / 100;
      val.textContent = inp.value;
      unlockAudio();
      applyVolumes();
      persistSettings();
    });
    inp.addEventListener('change', () => key === 'sfx' && sfx.click());
    return h('label.set-row', h('span.set-l', { text: label }), inp, val);
  };
  const toggle = (key, label, note) => {
    const b = h('button.chip' + (settings[key] ? '.on' : ''), { text: settings[key] ? '开' : '关' });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      settings[key] = !settings[key];
      b.classList.toggle('on', settings[key]);
      b.textContent = settings[key] ? '开' : '关';
      persistSettings();
      if (key === 'lowPower') {
        applyPower();
        resizeFx();
      }
      sfx.click();
    });
    return h('div.set-row', h('span.set-l', { html: label + (note ? `<small>${note}</small>` : '') }), b);
  };
  const speed = h('div.set-chips');
  for (const [v, n] of [[1, '常速'], [1.5, '快'], [2.2, '极快']]) {
    const b = h('button.chip' + (settings.speed === v ? '.on' : ''), { text: n });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      settings.speed = v;
      [...speed.children].forEach((x) => x.classList.toggle('on', x === b));
      persistSettings();
      sfx.click();
    });
    speed.append(b);
  }
  body.append(
    slider('music', '琴音（音乐）'),
    slider('sfx', '音效'),
    h('div.set-row', h('span.set-l', { text: '动画速度' }), speed),
    toggle('shake', '屏幕震动'),
    toggle('lowPower', '省电模式', '（减少粒子与动效，更省电）'),
    toggle('haptics', '触感反馈', '（支持的设备）'),
    toggle('confirmEnd', '结束回合确认', '（还有可出的牌时）'),
    toggle('cardTip', '手牌释义浮层', '（选中或悬停时自动展开；关掉后长按或右键查看）'),
    toggle('tutorial', '新手提示'),
  );
  // 存档：导出 / 导入（换设备、备份）与清除
  const act = (label, fn, cls = '') =>
    h('button.chip' + cls, {
      text: label,
      onclick: (e) => {
        e.stopPropagation();
        sfx.click();
        fn();
      },
    });
  body.append(
    h(
      'div.set-row.set-data',
      h('span.set-l', { html: '存档<small>（备份或换设备）</small>' }),
      h('div.set-chips', act('导出', exportSave), act('导入', importSave), act('清除', wipeData, '.danger')),
    ),
  );
  if (o.extra) body.append(o.extra);
  return body;
}

export function openSettings() {
  modal({ title: '设置', body: settingsBody(), buttons: [{ label: '完成', primary: true }] });
}

export function openMenu(o = {}) {
  const run = app.run;
  const body = h('div.menu-list');
  const m = modal({ title: '暂停', body, buttons: [{ label: '继续', primary: true }] });
  const item = (label, sub, fn, cls = '') =>
    h('button.menu-item' + (cls ? '.' + cls : ''), {
      html: `<b>${label}</b><small>${sub}</small>`,
      onclick: (e) => {
        e.stopPropagation();
        sfx.click();
        fn();
      },
    });
  body.append(
    item('设置', '音量 · 动画速度 · 提示', () => {
      m.close();
      openSettings();
    }),
    item('道典', '规则与五行说明', () => {
      m.close();
      import('./rules.js').then((r) => r.openRules());
    }),
    item('回到卷首', '进度已自动保存，可随时继续', () => {
      m.close();
      persistRun();
      go('title');
    }),
    item(
      '放弃此局',
      '结束本局并计入记录',
      async () => {
        m.close();
        if (!(await confirmBox('确定放弃这一局吗？<br><small>本局进度将无法恢复。</small>', '放弃', '再想想'))) return;
        if (run) recordRun(run, false, true);
        dropRun();
        go('title');
      },
      'danger',
    ),
  );
}

export async function wipeData() {
  if (!(await confirmBox('清除全部存档、记录与设置？<br><small>此操作无法撤销。</small>', '清除', '取消'))) return;
  wipeAll();
  location.reload();
}
export { meta, persistMeta, toast };
