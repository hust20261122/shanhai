// 屏幕路由：每个屏幕导出 mount(root, params) → { destroy?, onResize?, busy? }
import { h, anim } from './dom.js';
import { stage, onResize } from './stage.js';
import { app, persistRun } from './state.js';
import { hideTip } from './overlays.js';
import { fxToTop, resizeFx } from './fx.js';
import { playMusic } from './audio.js';

export const nav = {
  screens: {},
  name: null,
  cur: null,
  root: null,
  params: null,
  wantMusic: null,
};

let transitioning = false;

export async function go(name, params = {}, o = {}) {
  const mod = nav.screens[name];
  if (!mod) throw new Error('未知屏幕 ' + name);
  hideTip();
  const old = nav.root;
  const oldCur = nav.cur;
  const root = h('div.scr.scr-' + name);
  nav.name = name;
  nav.params = params;
  nav.root = root;
  app.screen = name;
  // 清理浮层
  stage.el.querySelectorAll('.modal-back, .deckview, .choice-back, .inspect, .toast, .coach, .rules, .tip').forEach((e) => e.remove());
  if (oldCur?.destroy) {
    try {
      oldCur.destroy();
    } catch (e) {
      console.error(e);
    }
  }
  stage.el.append(root);
  fxToTop();
  try {
    nav.cur = (await mod.mount(root, params)) || {};
  } catch (e) {
    console.error(e);
    nav.cur = {};
    root.append(h('div.err', { text: '出错了：' + e.message }));
  }
  if (old) {
    if (o.instant) old.remove();
    else {
      transitioning = true;
      old.style.zIndex = 5;
      old.style.pointerEvents = 'none';
      const dur = o.slow ? 650 : 360;
      root.animate([{ opacity: 0, transform: 'scale(1.025)' }, { opacity: 1, transform: 'none' }], { duration: dur, easing: 'ease-out' });
      await anim(old, [{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.9, easing: 'ease-in' }).catch(() => {});
      old.remove();
      transitioning = false;
    }
  }
}

// 根据当前一局所处的阶段跳转
export function toRun(o) {
  const r = app.run;
  if (!r) return go('title', {}, o);
  persistRun();
  const map = { treasure: 'reward', victory: 'end', defeat: 'end' };
  return go(map[r.screen] || r.screen, {}, o);
}

export function music(mode) {
  nav.wantMusic = mode;
  playMusic(mode);
}

onResize(() => {
  resizeFx();
  if (nav.cur?.onResize) nav.cur.onResize();
  else if (nav.name && !nav.cur?.busy?.()) go(nav.name, nav.params, { instant: true });
});
export { transitioning };
