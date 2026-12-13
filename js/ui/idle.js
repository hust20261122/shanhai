// 闲置与省电：无输入、无动画一段时间后暂停所有循环动效（CSS 动画停帧，合成器不再出帧），
// 更久之后音乐淡出并挂起音频上下文；任何触摸 / 按键立即唤醒。
// 手机放在桌上等上菜时，画面完全静止，耗电接近于零。
import { settings } from './state.js';

let stageEl = null;
let last = 0;
let timer = null;
let idle = false;
let sleeping = false;
let hooks = { sleep: null, wake: null, quietMs: () => 60000 };

const ambientMs = () => (settings.lowPower ? 6000 : 15000);
const now = () => performance.now();

export function initIdle(el, o = {}) {
  stageEl = el;
  hooks = { ...hooks, ...o };
  const onInput = () => poke(true);
  for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, onInput, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) poke(true);
  });
  applyPower();
  poke(true);
}

// 有输入或有脚本动画时调用：O(1)，不分配内存
export function poke(fromInput) {
  last = now();
  if (idle) {
    idle = false;
    stageEl?.classList.remove('idle');
  }
  if (fromInput && sleeping) {
    sleeping = false;
    hooks.wake?.();
  }
  if (!timer) timer = setTimeout(check, ambientMs());
}

// 懒惰计时：只在到点时检查一次，不足则补足剩余时间（无高频轮询）
function check() {
  timer = null;
  const dt = now() - last;
  if (!idle) {
    const left = ambientMs() - dt;
    if (left > 30) return void (timer = setTimeout(check, left));
    idle = true;
    stageEl?.classList.add('idle');
  }
  if (!sleeping) {
    const left = hooks.quietMs() - dt;
    if (left > 30) return void (timer = setTimeout(check, left));
    sleeping = true;
    hooks.sleep?.();
  }
}

export const isIdle = () => idle;

// 省电模式 / 系统「减少动态效果」
const reduceMQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = () => !!reduceMQ?.matches;
export const lowPower = () => !!settings.lowPower || reducedMotion();
export function applyPower() {
  stageEl?.classList.toggle('lowpower', lowPower());
}
reduceMQ?.addEventListener?.('change', applyPower);
