// 入口：舞台、纸纹、字体、音频解锁、路由、离线缓存
import { applySkin } from './ui/skin.js';
import { initStage } from './ui/stage.js';
import { initFx } from './ui/fx.js';
import { paperTexture } from './ui/art.js';
import { unlockAudio, audioReady, playMusic, audioSleep, audioWake, audioQuietMs } from './ui/audio.js';
import { initIdle } from './ui/idle.js';
import { stage } from './ui/stage.js';
import { nav, go } from './ui/nav.js';
import { app, dropRun, persistRun } from './ui/state.js';
import { toast } from './ui/overlays.js';
import { RUN_VERSION } from './engine/run.js';
import * as title from './ui/screens/title.js';
import * as charselect from './ui/screens/charselect.js';
import * as map from './ui/screens/map.js';
import * as combat from './ui/screens/combat.js';
import * as reward from './ui/screens/reward.js';
import * as event from './ui/screens/event.js';
import * as shop from './ui/screens/shop.js';
import * as rest from './ui/screens/rest.js';
import * as interlude from './ui/screens/interlude.js';
import * as end from './ui/screens/end.js';
import * as codex from './ui/screens/codex.js';

nav.screens = { title, charselect, map, combat, reward, event, shop, rest, actIntro: interlude, end, codex };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot() {
  initStage();
  const root = document.documentElement.style;
  root.setProperty('--tex', `url(${paperTexture(false)})`);
  root.setProperty('--tex-dark', `url(${paperTexture(true)})`);
  applySkin(root);
  initFx();
  initIdle(stage.el, { sleep: audioSleep, wake: audioWake, quietMs: audioQuietMs });
  // 旧版本存档无法兼容时丢弃
  if (app.run && app.run.v !== RUN_VERSION) dropRun();
  // 等字体（最多 2.5 秒）
  try {
    await Promise.race([Promise.all([document.fonts.load('40px SHBrush', '山海'), document.fonts.load('40px SHArt', '山'), document.fonts.load('20px SHKai', '墨卷')]), sleep(2500)]);
  } catch (e) {}
  // 首次交互时解锁音频
  const unlock = () => {
    unlockAudio();
    setTimeout(() => {
      if (nav.wantMusic) playMusic(nav.wantMusic);
      if (audioReady()) ['pointerdown', 'touchend', 'keydown', 'click'].forEach((ev) => removeEventListener(ev, unlock, true));
    }, 60);
  };
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach((ev) => addEventListener(ev, unlock, true));
  addEventListener('contextmenu', (e) => !e.target.closest?.('textarea, input') && e.preventDefault()); // 输入框保留长按 / 右键粘贴
  // 切后台时补存一次（战斗动画进行中不存，避免存到半个动作）
  const saveNow = () => !nav.cur?.busy?.() && persistRun();
  addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => document.hidden && saveNow());
  addEventListener('error', (e) => toast('出错了：' + (e.message || e.error), 2600));
  addEventListener('unhandledrejection', (e) => console.error(e.reason));
  await go('title', {}, { instant: true });
  const bootEl = document.getElementById('boot');
  bootEl.style.opacity = 0;
  setTimeout(() => bootEl.remove(), 600);
  registerSW();
}

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const local = ['localhost', '127.0.0.1', ''].includes(location.hostname) || location.protocol === 'file:';
  if (local && !location.search.includes('sw')) return; // 本地开发时不缓存
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); // 检查更新时总是向服务器要 sw.js
}

boot();
